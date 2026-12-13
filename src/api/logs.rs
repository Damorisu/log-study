//! 풀이 로그: 챌린지에 남기는 시도·막힘·해결 기록. 로그를 쓰면 그 챌린지에 자동으로 도전 신청된다.

use axum::{
    Json, Router,
    extract::{Path, Query, State},
    routing::{get, put},
};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, PgConnection};

use super::{Id, LogItem, access::Access, status, text};
use crate::{
    AppState,
    auth::{Auth, User, Viewer},
    error::{ApiResult, AppError, bad},
};

const MAX_COLLABORATORS: usize = 10;

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/logs", get(list).post(create))
        .route("/logs/{id}", get(detail).put(update).delete(remove))
        .route("/logs/{id}/collaboration", put(accept).delete(decline))
        .route("/collaborations", get(invites))
}

#[derive(Deserialize)]
struct Filter {
    status: Option<String>,
    limit: Option<i64>,
    order: Option<String>,
}

async fn list(
    State(s): State<AppState>,
    Viewer(viewer): Viewer,
    Query(f): Query<Filter>,
) -> ApiResult<Vec<LogItem>> {
    let limit = f.limit.unwrap_or(60).clamp(1, 200);
    let mut rows: Vec<LogItem> = sqlx::query_as(log_items!(
        "WHERE ($1::text IS NULL OR l.status = $1)
         ORDER BY ($3 AND l.status = 'stuck') DESC, l.created_at DESC LIMIT $2"
    ))
    .bind(f.status.filter(|s| !s.is_empty()))
    .bind(limit)
    .bind(f.order.as_deref() == Some("stuck"))
    .fetch_all(&s.db)
    .await?;
    Access::load(&s.db, viewer.as_ref()).await?.mark(&mut rows);
    Ok(Json(rows))
}

#[derive(Serialize, FromRow)]
struct Row {
    comment_count: i64,
    id: i64,
    challenge_id: i64,
    challenge_title: String,
    title: String,
    status: String,
    body: String,
    #[serde(skip)]
    author_id: i64,
    author_login: String,
    author: String,
    #[serde(rename = "standing", serialize_with = "crate::standing::serialize")]
    graduation_year: Option<i32>,
    created_at: String,
    updated_at: String,
    #[sqlx(default)]
    locked: bool,
}

#[derive(Serialize, FromRow)]
struct Collaborator {
    login_id: String,
    display_name: String,
    #[serde(rename = "standing", serialize_with = "crate::standing::serialize")]
    graduation_year: Option<i32>,
    status: String,
}

#[derive(Serialize)]
struct Detail {
    #[serde(flatten)]
    log: Row,
    /// 같은 챌린지에 남은 다른 로그
    related: Vec<LogItem>,
    collaborators: Vec<Collaborator>,
    can_edit: bool,
    can_delete: bool,
}

async fn find(s: &AppState, id: i64) -> Result<Row, AppError> {
    sqlx::query_as(concat!(
        "SELECT (SELECT count(*) FROM comments cm WHERE cm.log_id = l.id AND cm.deleted_at IS NULL) AS comment_count, l.id, l.challenge_id, c.title AS challenge_title, l.title, l.status, l.body,
                l.author_id, m.login_id AS author_login, m.display_name AS author, m.graduation_year, ",
        iso!("l.created_at"),
        " AS created_at, ",
        iso!("l.updated_at"),
        " AS updated_at
         FROM logs l JOIN challenges c ON c.id = l.challenge_id JOIN members m ON m.id = l.author_id
         WHERE l.id = $1"
    ))
    .bind(id)
    .fetch_optional(&s.db)
    .await?
    .ok_or(AppError::NotFound)
}

async fn detail(
    State(s): State<AppState>,
    Viewer(viewer): Viewer,
    Path(id): Path<i64>,
) -> ApiResult<Detail> {
    let mut log = find(&s, id).await?;
    let access = Access::load(&s.db, viewer.as_ref()).await?;
    if !access.can_read(log.id, log.challenge_id, log.author_id, &log.status) {
        log.locked = true;
        log.body.clear();
    }
    let mut related: Vec<LogItem> = sqlx::query_as(log_items!(
        "WHERE l.challenge_id = $1 AND l.id <> $2 ORDER BY l.created_at ASC"
    ))
    .bind(log.challenge_id)
    .bind(id)
    .fetch_all(&s.db)
    .await?;
    access.mark(&mut related);
    let viewer_id = viewer.as_ref().map_or(0, |v| v.id);
    let collaborators = sqlx::query_as(
        "SELECT m.login_id, m.display_name, m.graduation_year, lc.status
         FROM log_collaborators lc JOIN members m ON m.id = lc.member_id
         WHERE lc.log_id = $1 AND (lc.status = 'accepted' OR $2 OR lc.member_id = $3)
         ORDER BY lc.invited_at, m.login_id",
    )
    .bind(id)
    .bind(viewer_id == log.author_id)
    .bind(viewer_id)
    .fetch_all(&s.db)
    .await?;
    let can_edit = viewer.as_ref().is_some_and(|v| v.id == log.author_id);
    let can_delete = viewer.is_some_and(|v| v.can_edit(log.author_id));
    Ok(Json(Detail {
        log,
        related,
        collaborators,
        can_edit,
        can_delete,
    }))
}

pub async fn readable(s: &AppState, viewer: Option<&User>, id: i64) -> Result<bool, AppError> {
    let log = find(s, id).await?;
    Ok(Access::load(&s.db, viewer).await?.can_read(
        log.id,
        log.challenge_id,
        log.author_id,
        &log.status,
    ))
}

pub async fn pending_invites(db: &sqlx::PgPool, member_id: i64) -> Result<i64, sqlx::Error> {
    sqlx::query_scalar(
        "SELECT count(*) FROM log_collaborators WHERE member_id = $1 AND status = 'pending'",
    )
    .bind(member_id)
    .fetch_one(db)
    .await
}

async fn set_collaborators(
    conn: &mut PgConnection,
    log_id: i64,
    author_id: i64,
    logins: &[String],
) -> Result<(), AppError> {
    let mut wanted: Vec<String> = logins
        .iter()
        .map(|l| l.trim().trim_start_matches('@').to_lowercase())
        .filter(|l| !l.is_empty())
        .collect();
    wanted.sort();
    wanted.dedup();
    if wanted.len() > MAX_COLLABORATORS {
        return Err(bad(format!(
            "함께 푼 사람은 {MAX_COLLABORATORS}명까지 적을 수 있습니다."
        )));
    }
    let found: Vec<(i64, String)> =
        sqlx::query_as("SELECT id, login_id FROM members WHERE login_id = ANY($1)")
            .bind(&wanted)
            .fetch_all(&mut *conn)
            .await?;
    if let Some(missing) = wanted.iter().find(|w| !found.iter().any(|(_, l)| l == *w)) {
        return Err(bad(format!("없는 ID입니다: {missing}")));
    }
    if found.iter().any(|(id, _)| *id == author_id) {
        return Err(bad("자기 자신은 함께 푼 사람으로 적을 수 없습니다."));
    }
    let ids: Vec<i64> = found.into_iter().map(|(id, _)| id).collect();
    sqlx::query("DELETE FROM log_collaborators WHERE log_id = $1 AND NOT (member_id = ANY($2))")
        .bind(log_id)
        .bind(&ids)
        .execute(&mut *conn)
        .await?;
    sqlx::query(
        "INSERT INTO log_collaborators (log_id, member_id)
         SELECT $1, unnest($2::bigint[]) ON CONFLICT DO NOTHING",
    )
    .bind(log_id)
    .bind(&ids)
    .execute(&mut *conn)
    .await?;
    Ok(())
}

#[derive(Deserialize)]
struct CreateIn {
    challenge_id: i64,
    title: String,
    status: String,
    body: String,
    #[serde(default)]
    collaborators: Vec<String>,
}

async fn create(
    State(s): State<AppState>,
    Auth(user): Auth,
    Json(input): Json<CreateIn>,
) -> ApiResult<Id> {
    let title = text(&input.title, "제목", 1, 120)?;
    let body = text(&input.body, "본문", 1, 50_000)?;
    let status = status(&input.status)?;
    let mut tx = s.db.begin().await?;
    let exists: bool = sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM challenges WHERE id = $1)")
        .bind(input.challenge_id)
        .fetch_one(&mut *tx)
        .await?;
    if !exists {
        return Err(AppError::NotFound);
    }
    sqlx::query("INSERT INTO participations (challenge_id, member_id) VALUES ($1, $2) ON CONFLICT DO NOTHING")
        .bind(input.challenge_id)
        .bind(user.id)
        .execute(&mut *tx)
        .await?;
    let id: i64 = sqlx::query_scalar(
        "INSERT INTO logs (challenge_id, author_id, title, status, body) VALUES ($1, $2, $3, $4, $5) RETURNING id",
    )
    .bind(input.challenge_id)
    .bind(user.id)
    .bind(title)
    .bind(status)
    .bind(body)
    .fetch_one(&mut *tx)
    .await?;
    set_collaborators(&mut tx, id, user.id, &input.collaborators).await?;
    tx.commit().await?;
    Ok(Json(Id { id }))
}

#[derive(Deserialize)]
struct UpdateIn {
    title: String,
    status: String,
    body: String,
    collaborators: Option<Vec<String>>,
}

async fn update(
    State(s): State<AppState>,
    Auth(user): Auth,
    Path(id): Path<i64>,
    Json(input): Json<UpdateIn>,
) -> ApiResult<Id> {
    let current = find(&s, id).await?;
    // 로그는 쓴 사람만 고친다(운영진도 남의 기록은 고치지 않는다).
    if current.author_id != user.id {
        return Err(AppError::Forbidden);
    }
    let title = text(&input.title, "제목", 1, 120)?;
    let status = status(&input.status)?;
    let body = text(&input.body, "본문", 1, 50_000)?;
    let mut tx = s.db.begin().await?;
    sqlx::query(
        "UPDATE logs SET title = $2, status = $3, body = $4, updated_at = now() WHERE id = $1",
    )
    .bind(id)
    .bind(title)
    .bind(status)
    .bind(body)
    .execute(&mut *tx)
    .await?;
    if let Some(logins) = &input.collaborators {
        set_collaborators(&mut tx, id, user.id, logins).await?;
    }
    tx.commit().await?;
    Ok(Json(Id { id }))
}

async fn accept(State(s): State<AppState>, Auth(user): Auth, Path(id): Path<i64>) -> ApiResult<Id> {
    let mut tx = s.db.begin().await?;
    let challenge_id: i64 = sqlx::query_scalar(
        "UPDATE log_collaborators lc SET status = 'accepted', accepted_at = COALESCE(lc.accepted_at, now())
         FROM logs l
         WHERE lc.log_id = $1 AND lc.member_id = $2 AND l.id = lc.log_id
         RETURNING l.challenge_id",
    )
    .bind(id)
    .bind(user.id)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or(AppError::NotFound)?;
    sqlx::query("INSERT INTO participations (challenge_id, member_id) VALUES ($1, $2) ON CONFLICT DO NOTHING")
        .bind(challenge_id)
        .bind(user.id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(Json(Id { id }))
}

async fn decline(
    State(s): State<AppState>,
    Auth(user): Auth,
    Path(id): Path<i64>,
) -> ApiResult<Id> {
    let done = sqlx::query("DELETE FROM log_collaborators WHERE log_id = $1 AND member_id = $2")
        .bind(id)
        .bind(user.id)
        .execute(&s.db)
        .await?;
    if done.rows_affected() == 0 {
        return Err(AppError::NotFound);
    }
    Ok(Json(Id { id }))
}

#[derive(Serialize, FromRow)]
struct Invite {
    log_id: i64,
    log_title: String,
    status: String,
    challenge_id: i64,
    challenge_title: String,
    author_login: String,
    author: String,
    #[serde(rename = "standing", serialize_with = "crate::standing::serialize")]
    graduation_year: Option<i32>,
    invited_at: String,
}

async fn invites(State(s): State<AppState>, Auth(user): Auth) -> ApiResult<Vec<Invite>> {
    let rows = sqlx::query_as(concat!(
        "SELECT l.id AS log_id, l.title AS log_title, l.status, c.id AS challenge_id, c.title AS challenge_title,
                m.login_id AS author_login, m.display_name AS author, m.graduation_year, ",
        iso!("lc.invited_at"),
        " AS invited_at
         FROM log_collaborators lc
         JOIN logs l ON l.id = lc.log_id
         JOIN challenges c ON c.id = l.challenge_id
         JOIN members m ON m.id = l.author_id
         WHERE lc.member_id = $1 AND lc.status = 'pending'
         ORDER BY lc.invited_at DESC"
    ))
    .bind(user.id)
    .fetch_all(&s.db)
    .await?;
    Ok(Json(rows))
}

async fn remove(State(s): State<AppState>, Auth(user): Auth, Path(id): Path<i64>) -> ApiResult<Id> {
    let current = find(&s, id).await?;
    if !user.can_edit(current.author_id) {
        return Err(AppError::Forbidden);
    }
    sqlx::query("DELETE FROM logs WHERE id = $1")
        .bind(id)
        .execute(&s.db)
        .await?;
    Ok(Json(Id {
        id: current.challenge_id,
    }))
}
