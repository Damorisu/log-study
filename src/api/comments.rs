//! 댓글과 답글. 모든 변경은 같은 트랜잭션 잠금으로 부모 정리와 직렬화한다.
use super::{Id, text};
use crate::{
    AppState,
    auth::{Auth, Viewer},
    error::{ApiResult, AppError, bad},
};
use axum::{
    Json, Router,
    extract::{Path, State},
    routing::{get, patch},
};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/{kind}/{id}/comments", get(list).post(create))
        .route("/comments/{id}", patch(update).delete(remove))
}
type Target = (Option<i64>, Option<i64>, Option<i64>);
fn target(kind: &str, id: i64) -> Result<Target, AppError> {
    match kind {
        "notices" => Ok((Some(id), None, None)),
        "challenges" => Ok((None, Some(id), None)),
        "logs" => Ok((None, None, Some(id))),
        _ => Err(AppError::NotFound),
    }
}
#[derive(Serialize)]
struct CommentStanding(#[serde(serialize_with = "crate::standing::serialize")] Option<i32>);

#[derive(Serialize, FromRow)]
struct Comment {
    id: i64,
    parent_id: Option<i64>,
    author_login: Option<String>,
    author: Option<String>,
    body: String,
    created_at: String,
    edited_at: Option<String>,
    deleted: bool,
    can_edit: bool,
    can_delete: bool,
    #[serde(skip)]
    graduation_year: Option<i32>,
    #[sqlx(skip)]
    standing: Option<CommentStanding>,
}
async fn list(
    State(s): State<AppState>,
    Viewer(viewer): Viewer,
    Path((kind, id)): Path<(String, i64)>,
) -> ApiResult<Vec<Comment>> {
    let (n, c, l) = target(&kind, id)?;
    let exists: bool = sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM notices WHERE id=$1) OR EXISTS(SELECT 1 FROM challenges WHERE id=$2) OR EXISTS(SELECT 1 FROM logs WHERE id=$3)")
        .bind(n).bind(c).bind(l).fetch_one(&s.db).await?;
    if !exists {
        return Err(AppError::NotFound);
    }
    if let Some(log) = l
        && !super::logs::readable(&s, viewer.as_ref(), log).await?
    {
        return Err(AppError::Forbidden);
    }
    let mut rows: Vec<Comment> = sqlx::query_as(concat!(
        "SELECT cm.id, cm.parent_id, CASE WHEN cm.deleted_at IS NULL THEN m.login_id END AS author_login,
        CASE WHEN cm.deleted_at IS NULL THEN m.display_name END AS author, m.graduation_year,
        CASE WHEN cm.deleted_at IS NULL THEN cm.body ELSE '' END AS body, ",
        iso!("cm.created_at"), " AS created_at, ", iso!("cm.updated_at"), " AS edited_at,
        cm.deleted_at IS NOT NULL AS deleted,
        (cm.deleted_at IS NULL AND cm.author_id = $4) AS can_edit,
        (cm.deleted_at IS NULL AND (cm.author_id = $4 OR $5)) AS can_delete
        FROM comments cm JOIN members m ON m.id=cm.author_id
        WHERE cm.notice_id=$1 OR cm.challenge_id=$2 OR cm.log_id=$3 ORDER BY cm.created_at, cm.id"
    )).bind(n).bind(c).bind(l).bind(viewer.as_ref().map_or(0, |u|u.id))
        .bind(viewer.is_some_and(|u|u.is_admin())).fetch_all(&s.db).await?;
    for row in &mut rows {
        if !row.deleted {
            row.standing = Some(CommentStanding(row.graduation_year));
        }
    }
    Ok(Json(rows))
}
#[derive(Deserialize)]
struct Input {
    body: String,
    parent_id: Option<i64>,
}
async fn create(
    State(s): State<AppState>,
    Auth(user): Auth,
    Path((kind, id)): Path<(String, i64)>,
    Json(input): Json<Input>,
) -> ApiResult<Id> {
    let (n, c, l) = target(&kind, id)?;
    let body = text(&input.body, "댓글", 1, 5000)?;
    if let Some(log) = l
        && !super::logs::readable(&s, Some(&user), log).await?
    {
        return Err(AppError::Forbidden);
    }
    let mut tx = s.db.begin().await?;
    sqlx::query("SELECT pg_advisory_xact_lock(74201931)")
        .execute(&mut *tx)
        .await?;
    // FK 키 잠금은 대상 삭제와 경쟁하는 삽입도 안전하게 처리한다.
    let exists: bool=sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM notices WHERE id=$1 FOR KEY SHARE) OR EXISTS(SELECT 1 FROM challenges WHERE id=$2 FOR KEY SHARE) OR EXISTS(SELECT 1 FROM logs WHERE id=$3 FOR KEY SHARE)")
        .bind(n).bind(c).bind(l).fetch_one(&mut *tx).await?;
    if !exists {
        return Err(AppError::NotFound);
    }
    if let Some(parent) = input.parent_id {
        let valid:bool=sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM comments WHERE id=$1 AND deleted_at IS NULL AND (notice_id=$2 OR challenge_id=$3 OR log_id=$4))")
            .bind(parent).bind(n).bind(c).bind(l).fetch_one(&mut *tx).await?;
        if !valid {
            return Err(bad(
                "같은 글의 지워지지 않은 댓글에만 답글을 쓸 수 있습니다.",
            ));
        }
    }
    let id=sqlx::query_scalar("INSERT INTO comments(notice_id,challenge_id,log_id,parent_id,author_id,body) VALUES($1,$2,$3,$4,$5,$6) RETURNING id")
        .bind(n).bind(c).bind(l).bind(input.parent_id).bind(user.id).bind(body).fetch_one(&mut *tx).await?;
    tx.commit().await?;
    Ok(Json(Id { id }))
}
async fn update(
    State(s): State<AppState>,
    Auth(user): Auth,
    Path(id): Path<i64>,
    Json(input): Json<Input>,
) -> ApiResult<Id> {
    let body = text(&input.body, "댓글", 1, 5000)?;
    let mut tx = s.db.begin().await?;
    sqlx::query("SELECT pg_advisory_xact_lock(74201931)")
        .execute(&mut *tx)
        .await?;
    let author: i64 = sqlx::query_scalar(
        "SELECT author_id FROM comments WHERE id=$1 AND deleted_at IS NULL FOR UPDATE",
    )
    .bind(id)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or(AppError::NotFound)?;
    if author != user.id {
        return Err(AppError::Forbidden);
    }
    sqlx::query("UPDATE comments SET body=$2,updated_at=now() WHERE id=$1")
        .bind(id)
        .bind(body)
        .execute(&mut *tx)
        .await?;
    tx.commit().await?;
    Ok(Json(Id { id }))
}
async fn remove(State(s): State<AppState>, Auth(user): Auth, Path(id): Path<i64>) -> ApiResult<Id> {
    let mut tx = s.db.begin().await?;
    sqlx::query("SELECT pg_advisory_xact_lock(74201931)")
        .execute(&mut *tx)
        .await?;
    let (author, parent): (i64, Option<i64>) = sqlx::query_as(
        "SELECT author_id,parent_id FROM comments WHERE id=$1 AND deleted_at IS NULL FOR UPDATE",
    )
    .bind(id)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or(AppError::NotFound)?;
    if !user.can_edit(author) {
        return Err(AppError::Forbidden);
    }
    let children: bool =
        sqlx::query_scalar("SELECT EXISTS(SELECT 1 FROM comments WHERE parent_id=$1)")
            .bind(id)
            .fetch_one(&mut *tx)
            .await?;
    if children {
        sqlx::query("UPDATE comments SET body='',deleted_at=now() WHERE id=$1")
            .bind(id)
            .execute(&mut *tx)
            .await?;
    } else {
        sqlx::query("DELETE FROM comments WHERE id=$1")
            .bind(id)
            .execute(&mut *tx)
            .await?;
        let mut next = parent;
        while let Some(p) = next {
            let removed:Option<Option<i64>>=sqlx::query_scalar("DELETE FROM comments c WHERE c.id=$1 AND c.deleted_at IS NOT NULL AND NOT EXISTS(SELECT 1 FROM comments ch WHERE ch.parent_id=c.id) RETURNING parent_id")
                .bind(p).fetch_optional(&mut *tx).await?;
            next = removed.flatten();
        }
    }
    tx.commit().await?;
    Ok(Json(Id { id }))
}

#[cfg(test)]
mod tests {
    #[tokio::test]
    #[ignore = "로컬 PostgreSQL 접속이 필요합니다"]
    async fn migrations_enforce_targets_cascade_and_media_records() {
        let pool = sqlx::PgPool::connect(
            &std::env::var("DATABASE_URL")
                .unwrap_or_else(|_| "postgres:///log_study?host=/tmp".into()),
        )
        .await
        .unwrap();
        let mut tx = pool.begin().await.unwrap();
        sqlx::query("CREATE SCHEMA media_comments_test")
            .execute(&mut *tx)
            .await
            .unwrap();
        sqlx::query("SET LOCAL search_path TO media_comments_test, public")
            .execute(&mut *tx)
            .await
            .unwrap();
        sqlx::raw_sql(include_str!("../../migrations/0001_init.sql"))
            .execute(&mut *tx)
            .await
            .unwrap();
        sqlx::raw_sql(include_str!("../../migrations/0002_media.sql"))
            .execute(&mut *tx)
            .await
            .unwrap();
        sqlx::raw_sql(include_str!("../../migrations/0003_comments.sql"))
            .execute(&mut *tx)
            .await
            .unwrap();
        let member:i64=sqlx::query_scalar("INSERT INTO members(login_id,password_hash,display_name,role) VALUES('tester','!','Tester','admin') RETURNING id").fetch_one(&mut *tx).await.unwrap();
        let notice: i64 = sqlx::query_scalar(
            "INSERT INTO notices(author_id,title,body) VALUES($1,'Title','Body') RETURNING id",
        )
        .bind(member)
        .fetch_one(&mut *tx)
        .await
        .unwrap();
        let parent: i64 = sqlx::query_scalar(
            "INSERT INTO comments(notice_id,author_id,body) VALUES($1,$2,'Parent') RETURNING id",
        )
        .bind(notice)
        .bind(member)
        .fetch_one(&mut *tx)
        .await
        .unwrap();
        sqlx::query(
            "INSERT INTO comments(notice_id,parent_id,author_id,body) VALUES($1,$2,$3,'Reply')",
        )
        .bind(notice)
        .bind(parent)
        .bind(member)
        .execute(&mut *tx)
        .await
        .unwrap();
        sqlx::query("UPDATE comments SET body='',deleted_at=now() WHERE id=$1")
            .bind(parent)
            .execute(&mut *tx)
            .await
            .unwrap();
        let count: i64 = sqlx::query_scalar(
            "SELECT count(*) FROM comments WHERE notice_id=$1 AND deleted_at IS NULL",
        )
        .bind(notice)
        .fetch_one(&mut *tx)
        .await
        .unwrap();
        assert_eq!(count, 1);
        sqlx::query("DELETE FROM notices WHERE id=$1")
            .bind(notice)
            .execute(&mut *tx)
            .await
            .unwrap();
        let count: i64 = sqlx::query_scalar("SELECT count(*) FROM comments")
            .fetch_one(&mut *tx)
            .await
            .unwrap();
        assert_eq!(count, 0);
        sqlx::query("INSERT INTO uploads(sha256,member_id,mime,size,width,height) VALUES(repeat('a',64),$1,'image/png',24,2,3)").bind(member).execute(&mut *tx).await.unwrap();
        sqlx::query(
            "INSERT INTO link_previews(url,data) VALUES('https://example.com','null'::jsonb)",
        )
        .execute(&mut *tx)
        .await
        .unwrap();
        sqlx::query("SAVEPOINT invalid_comment")
            .execute(&mut *tx)
            .await
            .unwrap();
        let error = sqlx::query("INSERT INTO comments(author_id,body) VALUES($1,'Missing target')")
            .bind(member)
            .execute(&mut *tx)
            .await
            .unwrap_err();
        assert_eq!(
            error.as_database_error().unwrap().code().as_deref(),
            Some("23514")
        );
        sqlx::query("ROLLBACK TO SAVEPOINT invalid_comment")
            .execute(&mut *tx)
            .await
            .unwrap();
        tx.rollback().await.unwrap();
    }
}
