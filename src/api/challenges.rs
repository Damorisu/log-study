//! 챌린지: 회원 누구나 내고, 누구나 도전을 신청하고 그만둘 수 있다.

use axum::{
    Json, Router,
    extract::{Path, Query, State},
    routing::{get, post, put},
};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;

use super::{Id, LogItem, access::Access, text};
use crate::{
    AppState,
    auth::{Auth, Viewer},
    discord::NewChallenge,
    error::{ApiResult, AppError, bad},
};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/challenges", get(list).post(create))
        .route("/challenges/{id}", get(detail).put(update).delete(remove))
        .route("/challenges/{id}/participants", post(join).delete(leave))
        .route("/challenges/{id}/difficulty", put(vote).delete(unvote))
}

pub const LEVELS: std::ops::RangeInclusive<i16> = 1..=30;

pub const CATEGORIES: [&str; 9] = [
    "algorithm",
    "implementation",
    "math",
    "ai",
    "web",
    "systems",
    "security",
    "data",
    "etc",
];

#[derive(Deserialize)]
struct Filter {
    category: Option<String>,
    tier: Option<i16>,
    q: Option<String>,
}

#[derive(Serialize, FromRow)]
struct Item {
    comment_count: i64,
    id: i64,
    title: String,
    summary: String,
    category: String,
    difficulty: i16,
    tags: Vec<String>,
    author_login: String,
    author: String,
    participant_count: i64,
    solved_count: i64,
    doing_count: i64,
    stuck_count: i64,
    created_at: String,
}

async fn list(State(s): State<AppState>, Query(f): Query<Filter>) -> ApiResult<Vec<Item>> {
    let rows = sqlx::query_as(concat!(
        "SELECT (SELECT count(*) FROM comments cm WHERE cm.challenge_id = c.id AND cm.deleted_at IS NULL) AS comment_count, c.id, c.title, c.summary, c.category, ",
        level!(),
        " AS difficulty, c.tags,
                m.login_id AS author_login, m.display_name AS author,
                (SELECT count(*) FROM participations p WHERE p.challenge_id = c.id) AS participant_count,
                count(l.id) FILTER (WHERE l.status = 'solved') AS solved_count,
                count(l.id) FILTER (WHERE l.status = 'doing') AS doing_count,
                count(l.id) FILTER (WHERE l.status = 'stuck') AS stuck_count, ",
        iso!("c.created_at"),
        " AS created_at
         FROM challenges c
         JOIN members m ON m.id = c.author_id
         LEFT JOIN logs l ON l.challenge_id = c.id
         WHERE ($1::text IS NULL OR c.category = $1)
           AND ($2::smallint IS NULL OR (",
        level!(),
        " - 1) / 5 + 1 = $2)
           AND ($3::text IS NULL OR c.title ILIKE '%' || $3 || '%' OR c.summary ILIKE '%' || $3 || '%'
                OR $3 = ANY(c.tags))
         GROUP BY c.id, m.id
         ORDER BY c.created_at DESC"
    ))
    .bind(f.category.filter(|c| !c.is_empty()))
    .bind(f.tier)
    .bind(f.q.map(|q| q.trim().to_string()).filter(|q| !q.is_empty()))
    .fetch_all(&s.db)
    .await?;
    Ok(Json(rows))
}

#[derive(Serialize, FromRow)]
struct Row {
    comment_count: i64,
    id: i64,
    title: String,
    summary: String,
    body: String,
    category: String,
    difficulty: i16,
    setter_difficulty: i16,
    vote_count: i64,
    tags: Vec<String>,
    #[serde(skip)]
    author_id: i64,
    author_login: String,
    author: String,
    #[serde(
        rename = "author_standing",
        serialize_with = "crate::standing::serialize"
    )]
    graduation_year: Option<i32>,
    created_at: String,
}

#[derive(Serialize, FromRow)]
struct Participant {
    login_id: String,
    display_name: String,
    #[serde(rename = "standing", serialize_with = "crate::standing::serialize")]
    graduation_year: Option<i32>,
}

#[derive(Serialize)]
struct Detail {
    #[serde(flatten)]
    challenge: Row,
    /// 오래된 것부터: 먼저 도전한 사람의 로그가 위에 온다.
    logs: Vec<LogItem>,
    participants: Vec<Participant>,
    joined: bool,
    can_edit: bool,
    can_vote: bool,
    my_vote: Option<i16>,
}

async fn find(s: &AppState, id: i64) -> Result<Row, AppError> {
    sqlx::query_as(concat!(
        "SELECT (SELECT count(*) FROM comments cm WHERE cm.challenge_id = c.id AND cm.deleted_at IS NULL) AS comment_count, c.id, c.title, c.summary, c.body, c.category, ",
        level!(),
        " AS difficulty, c.difficulty AS setter_difficulty,
                (SELECT count(*) ",
        counted_votes!(),
        ") AS vote_count, c.tags,
                c.author_id, m.login_id AS author_login, m.display_name AS author, m.graduation_year, ",
        iso!("c.created_at"),
        " AS created_at
         FROM challenges c JOIN members m ON m.id = c.author_id WHERE c.id = $1"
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
    let challenge = find(&s, id).await?;
    let mut logs: Vec<LogItem> = sqlx::query_as(log_items!(
        "WHERE l.challenge_id = $1 ORDER BY l.created_at ASC"
    ))
    .bind(id)
    .fetch_all(&s.db)
    .await?;
    let access = Access::load(&s.db, viewer.as_ref()).await?;
    access.mark(&mut logs);
    let can_vote = viewer
        .as_ref()
        .is_some_and(|v| v.id != challenge.author_id && access.solved(id));
    let my_vote = match &viewer {
        Some(v) => {
            sqlx::query_scalar(
                "SELECT level FROM difficulty_votes WHERE challenge_id = $1 AND member_id = $2",
            )
            .bind(id)
            .bind(v.id)
            .fetch_optional(&s.db)
            .await?
        }
        None => None,
    };
    let participants: Vec<Participant> = sqlx::query_as(
        "SELECT m.login_id, m.display_name, m.graduation_year
         FROM participations p JOIN members m ON m.id = p.member_id
         WHERE p.challenge_id = $1 ORDER BY p.joined_at",
    )
    .bind(id)
    .fetch_all(&s.db)
    .await?;
    let joined = viewer
        .as_ref()
        .is_some_and(|v| participants.iter().any(|p| p.login_id == v.login_id));
    let can_edit = viewer
        .as_ref()
        .is_some_and(|v| v.can_edit(challenge.author_id));
    Ok(Json(Detail {
        challenge,
        logs,
        participants,
        joined,
        can_edit,
        can_vote,
        my_vote,
    }))
}

#[derive(Deserialize)]
struct ChallengeIn {
    title: String,
    summary: String,
    body: String,
    category: String,
    difficulty: i16,
    tags: Vec<String>,
}

fn validate(input: ChallengeIn) -> Result<ChallengeIn, AppError> {
    if !CATEGORIES.contains(&input.category.as_str()) {
        return Err(bad("분야를 골라 주세요."));
    }
    if !LEVELS.contains(&input.difficulty) {
        return Err(bad("난이도를 골라 주세요."));
    }
    let mut tags: Vec<String> = Vec::new();
    for t in input.tags {
        let t = text(&t, "태그", 0, 20)?;
        if !t.is_empty() && !tags.contains(&t) {
            tags.push(t);
        }
    }
    if tags.len() > 6 {
        return Err(bad("태그는 6개까지 붙일 수 있습니다."));
    }
    Ok(ChallengeIn {
        title: text(&input.title, "제목", 1, 120)?,
        summary: text(&input.summary, "한 줄 요약", 1, 200)?,
        body: text(&input.body, "본문", 0, 50_000)?,
        category: input.category,
        difficulty: input.difficulty,
        tags,
    })
}

async fn create(
    State(s): State<AppState>,
    Auth(user): Auth,
    Json(input): Json<ChallengeIn>,
) -> ApiResult<Id> {
    let v = validate(input)?;
    let mut tx = s.db.begin().await?;
    let (id, created_at): (i64, String) = sqlx::query_as(concat!(
        "INSERT INTO challenges (author_id, title, summary, body, category, difficulty, tags)
         VALUES ($1, $2, $3, $4, $5, $6, $7) RETURNING id, ",
        iso!("created_at")
    ))
    .bind(user.id)
    .bind(&v.title)
    .bind(&v.summary)
    .bind(v.body)
    .bind(&v.category)
    .bind(v.difficulty)
    .bind(&v.tags)
    .fetch_one(&mut *tx)
    .await?;
    // 낸 사람도 처음부터 도전자로 둔다.
    sqlx::query("INSERT INTO participations (challenge_id, member_id) VALUES ($1, $2)")
        .bind(id)
        .bind(user.id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    if let Some(hook) = &s.discord {
        hook.announce(NewChallenge {
            id,
            title: v.title,
            summary: v.summary,
            category: v.category,
            difficulty: v.difficulty,
            tags: v.tags,
            author: user.display_name,
            author_login: user.login_id,
            created_at,
        });
    }
    Ok(Json(Id { id }))
}

async fn update(
    State(s): State<AppState>,
    Auth(user): Auth,
    Path(id): Path<i64>,
    Json(input): Json<ChallengeIn>,
) -> ApiResult<Id> {
    let current = find(&s, id).await?;
    if !user.can_edit(current.author_id) {
        return Err(AppError::Forbidden);
    }
    let v = validate(input)?;
    sqlx::query(
        "UPDATE challenges SET title = $2, summary = $3, body = $4, category = $5, difficulty = $6,
                tags = $7, updated_at = now()
         WHERE id = $1",
    )
    .bind(id)
    .bind(v.title)
    .bind(v.summary)
    .bind(v.body)
    .bind(v.category)
    .bind(v.difficulty)
    .bind(v.tags)
    .execute(&s.db)
    .await?;
    Ok(Json(Id { id }))
}

async fn remove(State(s): State<AppState>, Auth(user): Auth, Path(id): Path<i64>) -> ApiResult<Id> {
    let current = find(&s, id).await?;
    if !user.can_edit(current.author_id) {
        return Err(AppError::Forbidden);
    }
    let mut tx = s.db.begin().await?;
    // FK 삽입과 삭제를 직렬화한 뒤 다른 회원의 로그를 검사한다.
    sqlx::query("SELECT id FROM challenges WHERE id = $1 FOR UPDATE")
        .bind(id)
        .fetch_optional(&mut *tx)
        .await?
        .ok_or(AppError::NotFound)?;
    let others: i64 =
        sqlx::query_scalar("SELECT count(*) FROM logs WHERE challenge_id = $1 AND author_id <> $2")
            .bind(id)
            .bind(current.author_id)
            .fetch_one(&mut *tx)
            .await?;
    if others > 0 {
        return Err(AppError::Conflict(
            "다른 회원의 풀이 로그가 있어 지울 수 없습니다.".into(),
        ));
    }
    sqlx::query("DELETE FROM challenges WHERE id = $1")
        .bind(id)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(Json(Id { id }))
}

async fn join(State(s): State<AppState>, Auth(user): Auth, Path(id): Path<i64>) -> ApiResult<Id> {
    find(&s, id).await?;
    sqlx::query("INSERT INTO participations (challenge_id, member_id) VALUES ($1, $2) ON CONFLICT DO NOTHING")
        .bind(id)
        .bind(user.id)
        .execute(&s.db)
        .await?;
    Ok(Json(Id { id }))
}

async fn leave(State(s): State<AppState>, Auth(user): Auth, Path(id): Path<i64>) -> ApiResult<Id> {
    sqlx::query("DELETE FROM participations WHERE challenge_id = $1 AND member_id = $2")
        .bind(id)
        .bind(user.id)
        .execute(&s.db)
        .await?;
    Ok(Json(Id { id }))
}

#[derive(Deserialize)]
struct VoteIn {
    level: i16,
}

async fn vote(
    State(s): State<AppState>,
    Auth(user): Auth,
    Path(id): Path<i64>,
    Json(input): Json<VoteIn>,
) -> ApiResult<Id> {
    let challenge = find(&s, id).await?;
    if !LEVELS.contains(&input.level) {
        return Err(bad("난이도를 골라 주세요."));
    }
    if challenge.author_id == user.id {
        return Err(bad("낸 사람은 난이도를 고치기에서 정합니다."));
    }
    if !Access::load(&s.db, Some(&user)).await?.solved(id) {
        return Err(bad(
            "이 챌린지를 해결한 사람만 난이도를 평가할 수 있습니다.",
        ));
    }
    sqlx::query(
        "INSERT INTO difficulty_votes (challenge_id, member_id, level) VALUES ($1, $2, $3)
         ON CONFLICT (challenge_id, member_id) DO UPDATE SET level = EXCLUDED.level, voted_at = now()",
    )
    .bind(id)
    .bind(user.id)
    .bind(input.level)
    .execute(&s.db)
    .await?;
    Ok(Json(Id { id }))
}

async fn unvote(State(s): State<AppState>, Auth(user): Auth, Path(id): Path<i64>) -> ApiResult<Id> {
    sqlx::query("DELETE FROM difficulty_votes WHERE challenge_id = $1 AND member_id = $2")
        .bind(id)
        .bind(user.id)
        .execute(&s.db)
        .await?;
    Ok(Json(Id { id }))
}
