//! 공지: 읽기는 누구나, 쓰기는 운영진만.

use axum::{
    Json, Router,
    extract::{Path, State},
    routing::get,
};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;

use super::{Id, text};
use crate::{
    AppState,
    auth::{Auth, Viewer},
    error::{ApiResult, AppError},
};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/notices", get(list).post(create))
        .route("/notices/{id}", get(detail).put(update).delete(remove))
}

#[derive(Serialize, FromRow)]
struct Item {
    comment_count: i64,
    id: i64,
    title: String,
    pinned: bool,
    excerpt: String,
    author: String,
    created_at: String,
}

async fn list(State(s): State<AppState>) -> ApiResult<Vec<Item>> {
    let rows = sqlx::query_as(concat!(
        "SELECT (SELECT count(*) FROM comments cm WHERE cm.notice_id = n.id AND cm.deleted_at IS NULL) AS comment_count, n.id, n.title, n.pinned, left(n.body, 200) AS excerpt, m.display_name AS author, ",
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
    comment_count: i64,
    id: i64,
    title: String,
    pinned: bool,
    body: String,
    author_login: String,
    author: String,
    created_at: String,
}

#[derive(Serialize)]
struct Detail {
    #[serde(flatten)]
    notice: Notice,
    can_edit: bool,
}

async fn detail(
    State(s): State<AppState>,
    Viewer(viewer): Viewer,
    Path(id): Path<i64>,
) -> ApiResult<Detail> {
    let notice = sqlx::query_as(concat!(
        "SELECT (SELECT count(*) FROM comments cm WHERE cm.notice_id = n.id AND cm.deleted_at IS NULL) AS comment_count, n.id, n.title, n.pinned, n.body, m.login_id AS author_login, m.display_name AS author, ",
        iso!("n.created_at"),
        " AS created_at
         FROM notices n JOIN members m ON m.id = n.author_id WHERE n.id = $1"
    ))
    .bind(id)
    .fetch_optional(&s.db)
    .await?
    .ok_or(AppError::NotFound)?;
    let can_edit = viewer.is_some_and(|v| v.is_admin());
    Ok(Json(Detail { notice, can_edit }))
}

#[derive(Deserialize)]
struct NoticeIn {
    title: String,
    body: String,
    pinned: bool,
}

async fn create(
    State(s): State<AppState>,
    Auth(user): Auth,
    Json(input): Json<NoticeIn>,
) -> ApiResult<Id> {
    if !user.is_admin() {
        return Err(AppError::Forbidden);
    }
    let id = sqlx::query_scalar(
        "INSERT INTO notices (author_id, title, body, pinned) VALUES ($1, $2, $3, $4) RETURNING id",
    )
    .bind(user.id)
    .bind(text(&input.title, "제목", 1, 120)?)
    .bind(text(&input.body, "본문", 1, 50_000)?)
    .bind(input.pinned)
    .fetch_one(&s.db)
    .await?;
    Ok(Json(Id { id }))
}

async fn update(
    State(s): State<AppState>,
    Auth(user): Auth,
    Path(id): Path<i64>,
    Json(input): Json<NoticeIn>,
) -> ApiResult<Id> {
    if !user.is_admin() {
        return Err(AppError::Forbidden);
    }
    let done = sqlx::query(
        "UPDATE notices SET title = $2, body = $3, pinned = $4, updated_at = now() WHERE id = $1",
    )
    .bind(id)
    .bind(text(&input.title, "제목", 1, 120)?)
    .bind(text(&input.body, "본문", 1, 50_000)?)
    .bind(input.pinned)
    .execute(&s.db)
    .await?;
    if done.rows_affected() == 0 {
        return Err(AppError::NotFound);
    }
    Ok(Json(Id { id }))
}

async fn remove(State(s): State<AppState>, Auth(user): Auth, Path(id): Path<i64>) -> ApiResult<Id> {
    if !user.is_admin() {
        return Err(AppError::Forbidden);
    }
    sqlx::query("DELETE FROM notices WHERE id = $1")
        .bind(id)
        .execute(&s.db)
        .await?;
    Ok(Json(Id { id }))
}
