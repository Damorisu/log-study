//! 풀이 로그: 챌린지에 남기는 시도·막힘·해결 기록. 로그를 쓰면 그 챌린지에 자동으로 도전 신청된다.

use axum::{
    Json, Router,
    extract::{Path, Query, State},
    routing::get,
};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;

use super::{Id, LogItem, status, text};
use crate::{
    AppState,
    auth::{Auth, Viewer},
    error::{ApiResult, AppError},
};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/logs", get(list).post(create))
        .route("/logs/{id}", get(detail).put(update).delete(remove))
}

#[derive(Deserialize)]
struct Filter {
    status: Option<String>,
    limit: Option<i64>,
}

async fn list(State(s): State<AppState>, Query(f): Query<Filter>) -> ApiResult<Vec<LogItem>> {
    let limit = f.limit.unwrap_or(60).clamp(1, 200);
    let rows = sqlx::query_as(log_items!(
        "WHERE ($1::text IS NULL OR l.status = $1) ORDER BY l.created_at DESC LIMIT $2"
    ))
    .bind(f.status.filter(|s| !s.is_empty()))
    .bind(limit)
    .fetch_all(&s.db)
    .await?;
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
}

#[derive(Serialize)]
struct Detail {
    #[serde(flatten)]
    log: Row,
    /// 같은 챌린지에 남은 다른 로그
    related: Vec<LogItem>,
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
    let log = find(&s, id).await?;
    let related = sqlx::query_as(log_items!(
        "WHERE l.challenge_id = $1 AND l.id <> $2 ORDER BY l.created_at ASC"
    ))
    .bind(log.challenge_id)
    .bind(id)
    .fetch_all(&s.db)
    .await?;
    let can_edit = viewer.as_ref().is_some_and(|v| v.id == log.author_id);
    let can_delete = viewer.is_some_and(|v| v.can_edit(log.author_id));
    Ok(Json(Detail {
        log,
        related,
        can_edit,
        can_delete,
    }))
}

#[derive(Deserialize)]
struct CreateIn {
    challenge_id: i64,
    title: String,
    status: String,
    body: String,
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
    tx.commit().await?;
    Ok(Json(Id { id }))
}

#[derive(Deserialize)]
struct UpdateIn {
    title: String,
    status: String,
    body: String,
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
    sqlx::query(
        "UPDATE logs SET title = $2, status = $3, body = $4, updated_at = now() WHERE id = $1",
    )
    .bind(id)
    .bind(text(&input.title, "제목", 1, 120)?)
    .bind(status(&input.status)?)
    .bind(text(&input.body, "본문", 1, 50_000)?)
    .execute(&s.db)
    .await?;
    Ok(Json(Id { id }))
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
