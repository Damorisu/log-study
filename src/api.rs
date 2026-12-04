//! 읽기 전용 JSON API (1차). 쓰기와 인증은 2차에서 붙인다.

use axum::{
    Json, Router,
    extract::{Path, Query, State},
    routing::get,
};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;

use crate::{
    AppState,
    error::{ApiResult, AppError},
};

/// 시각은 모두 UTC ISO-8601 문자열로 내보낸다. 표시는 브라우저가 한다.
macro_rules! iso {
    ($col:literal) => {
        concat!("to_char(", $col, " AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"')")
    };
}

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/stats", get(stats))
        .route("/cohorts", get(cohorts))
        .route("/notices", get(notices))
        .route("/notices/{id}", get(notice))
        .route("/challenges", get(challenges))
        .route("/challenges/{id}", get(challenge))
        .route("/logs", get(logs))
        .route("/logs/{id}", get(log))
}

#[derive(Serialize, FromRow)]
struct Stats {
    members: i64,
    challenges: i64,
    logs: i64,
    solved: i64,
    current_cohort: i32,
}

async fn stats(State(s): State<AppState>) -> ApiResult<Stats> {
    let row = sqlx::query_as(
        "SELECT (SELECT count(*) FROM members) AS members,
                (SELECT count(*) FROM challenges) AS challenges,
                (SELECT count(*) FROM logs) AS logs,
                (SELECT count(*) FROM logs WHERE status = 'solved') AS solved,
                (SELECT coalesce(max(cohort), 0) FROM members) AS current_cohort",
    )
    .fetch_one(&s.db)
    .await?;
    Ok(Json(row))
}

/// 기수별 활동량: 홈 화면의 "기수 연대기"에 쓴다.
#[derive(Serialize, FromRow)]
struct Cohort {
    cohort: i32,
    members: i64,
    challenges: i64,
    logs: i64,
    solved: i64,
}

async fn cohorts(State(s): State<AppState>) -> ApiResult<Vec<Cohort>> {
    let rows = sqlx::query_as(
        "SELECT m.cohort,
                count(DISTINCT m.id) AS members,
                (SELECT count(*) FROM challenges c WHERE c.cohort = m.cohort) AS challenges,
                count(l.id) AS logs,
                count(l.id) FILTER (WHERE l.status = 'solved') AS solved
         FROM members m LEFT JOIN logs l ON l.author_id = m.id
         GROUP BY m.cohort ORDER BY m.cohort",
    )
    .fetch_all(&s.db)
    .await?;
    Ok(Json(rows))
}

#[derive(Serialize, FromRow)]
struct NoticeItem {
    id: i64,
    title: String,
    pinned: bool,
    excerpt: String,
    author: String,
    author_cohort: i32,
    created_at: String,
}

async fn notices(State(s): State<AppState>) -> ApiResult<Vec<NoticeItem>> {
    let rows = sqlx::query_as(concat!(
        "SELECT n.id, n.title, n.pinned, left(n.body, 200) AS excerpt,
                m.name AS author, m.cohort AS author_cohort, ",
        iso!("n.created_at"),
        " AS created_at
         FROM notices n JOIN members m ON m.id = n.author_id
         ORDER BY n.pinned DESC, n.created_at DESC"
    ))
    .fetch_all(&s.db)
    .await?;
    Ok(Json(rows))
}

#[derive(Serialize, FromRow)]
struct Notice {
    id: i64,
    title: String,
    pinned: bool,
    body: String,
    author: String,
    author_cohort: i32,
    created_at: String,
}

async fn notice(State(s): State<AppState>, Path(id): Path<i64>) -> ApiResult<Notice> {
    let row = sqlx::query_as(concat!(
        "SELECT n.id, n.title, n.pinned, n.body, m.name AS author, m.cohort AS author_cohort, ",
        iso!("n.created_at"),
        " AS created_at
         FROM notices n JOIN members m ON m.id = n.author_id WHERE n.id = $1"
    ))
    .bind(id)
    .fetch_optional(&s.db)
    .await?
    .ok_or(AppError::NotFound)?;
    Ok(Json(row))
}

#[derive(Deserialize)]
struct ChallengeFilter {
    category: Option<String>,
    difficulty: Option<i16>,
    q: Option<String>,
}

#[derive(Serialize, FromRow)]
struct ChallengeItem {
    id: i64,
    title: String,
    summary: String,
    category: String,
    difficulty: i16,
    tags: Vec<String>,
    cohort: i32,
    author: String,
    log_count: i64,
    solved_count: i64,
    doing_count: i64,
    stuck_count: i64,
    created_at: String,
}

async fn challenges(
    State(s): State<AppState>,
    Query(f): Query<ChallengeFilter>,
) -> ApiResult<Vec<ChallengeItem>> {
    let q = f.q.filter(|q| !q.trim().is_empty());
    let rows = sqlx::query_as(concat!(
        "SELECT c.id, c.title, c.summary, c.category, c.difficulty, c.tags, c.cohort,
                m.name AS author,
                count(l.id) AS log_count,
                count(l.id) FILTER (WHERE l.status = 'solved') AS solved_count,
                count(l.id) FILTER (WHERE l.status = 'doing') AS doing_count,
                count(l.id) FILTER (WHERE l.status = 'stuck') AS stuck_count, ",
        iso!("c.created_at"),
        " AS created_at
         FROM challenges c
         JOIN members m ON m.id = c.author_id
         LEFT JOIN logs l ON l.challenge_id = c.id
         WHERE ($1::text IS NULL OR c.category = $1)
           AND ($2::smallint IS NULL OR c.difficulty = $2)
           AND ($3::text IS NULL OR c.title ILIKE '%' || $3 || '%' OR c.summary ILIKE '%' || $3 || '%'
                OR $3 = ANY(c.tags))
         GROUP BY c.id, m.name
         ORDER BY c.cohort DESC, c.created_at DESC"
    ))
    .bind(f.category.filter(|c| !c.is_empty()))
    .bind(f.difficulty)
    .bind(q)
    .fetch_all(&s.db)
    .await?;
    Ok(Json(rows))
}

#[derive(Serialize, FromRow)]
struct ChallengeRow {
    id: i64,
    title: String,
    summary: String,
    body: String,
    category: String,
    difficulty: i16,
    tags: Vec<String>,
    cohort: i32,
    author: String,
    author_cohort: i32,
    created_at: String,
}

#[derive(Serialize, FromRow)]
struct LogItem {
    id: i64,
    challenge_id: i64,
    challenge_title: String,
    title: String,
    status: String,
    excerpt: String,
    author: String,
    author_cohort: i32,
    created_at: String,
}

/// 로그 목록 공통 SELECT. 뒤에 WHERE·ORDER BY를 이어 붙인다(모두 리터럴, 값은 바인딩).
macro_rules! log_items {
    ($rest:literal) => { concat!(
    "SELECT l.id, l.challenge_id, c.title AS challenge_title, l.title, l.status,
            left(l.body, 220) AS excerpt, m.name AS author, m.cohort AS author_cohort, ",
    iso!("l.created_at"),
    " AS created_at
     FROM logs l JOIN challenges c ON c.id = l.challenge_id JOIN members m ON m.id = l.author_id ",
    $rest)
    };
}

#[derive(Serialize)]
struct ChallengeDetail {
    #[serde(flatten)]
    challenge: ChallengeRow,
    /// 오래된 것부터: 선배의 로그가 위, 후배의 로그가 아래로 이어진다.
    logs: Vec<LogItem>,
}

async fn challenge(State(s): State<AppState>, Path(id): Path<i64>) -> ApiResult<ChallengeDetail> {
    let challenge: ChallengeRow = sqlx::query_as(concat!(
        "SELECT c.id, c.title, c.summary, c.body, c.category, c.difficulty, c.tags, c.cohort,
                m.name AS author, m.cohort AS author_cohort, ",
        iso!("c.created_at"),
        " AS created_at
         FROM challenges c JOIN members m ON m.id = c.author_id WHERE c.id = $1"
    ))
    .bind(id)
    .fetch_optional(&s.db)
    .await?
    .ok_or(AppError::NotFound)?;
    let logs = sqlx::query_as(log_items!(
        "WHERE l.challenge_id = $1 ORDER BY l.created_at ASC"
    ))
    .bind(id)
    .fetch_all(&s.db)
    .await?;
    Ok(Json(ChallengeDetail { challenge, logs }))
}

#[derive(Deserialize)]
struct LogFilter {
    status: Option<String>,
    limit: Option<i64>,
}

async fn logs(State(s): State<AppState>, Query(f): Query<LogFilter>) -> ApiResult<Vec<LogItem>> {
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
struct LogRow {
    id: i64,
    challenge_id: i64,
    challenge_title: String,
    challenge_category: String,
    title: String,
    status: String,
    body: String,
    author: String,
    author_cohort: i32,
    created_at: String,
    updated_at: String,
}

#[derive(Serialize)]
struct LogDetail {
    #[serde(flatten)]
    log: LogRow,
    /// 같은 챌린지에 남은 다른 로그(다른 기수의 시도).
    related: Vec<LogItem>,
}

async fn log(State(s): State<AppState>, Path(id): Path<i64>) -> ApiResult<LogDetail> {
    let log: LogRow = sqlx::query_as(concat!(
        "SELECT l.id, l.challenge_id, c.title AS challenge_title, c.category AS challenge_category,
                l.title, l.status, l.body, m.name AS author, m.cohort AS author_cohort, ",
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
    .ok_or(AppError::NotFound)?;
    let related = sqlx::query_as(log_items!(
        "WHERE l.challenge_id = $1 AND l.id <> $2 ORDER BY l.created_at ASC"
    ))
    .bind(log.challenge_id)
    .bind(id)
    .fetch_all(&s.db)
    .await?;
    Ok(Json(LogDetail { log, related }))
}
