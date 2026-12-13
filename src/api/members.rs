//! 회원 프로필: 도전 중인 챌린지와 남긴 로그를 모아 보여 준다.

use axum::{
    Json, Router,
    extract::{Path, State},
    routing::get,
};
use serde::Serialize;
use sqlx::FromRow;

use super::LogItem;
use crate::{
    AppState,
    auth::Viewer,
    error::{ApiResult, AppError},
};

pub fn router() -> Router<AppState> {
    Router::new().route("/members/{login_id}", get(profile))
}

#[derive(Serialize, FromRow)]
struct Member {
    #[serde(skip)]
    id: i64,
    login_id: String,
    display_name: String,
    role: String,
    bio: String,
    github: String,
    website: String,
    #[serde(rename = "standing", serialize_with = "crate::standing::serialize")]
    graduation_year: Option<i32>,
    created_at: String,
}

#[derive(Serialize, FromRow)]
struct Joined {
    id: i64,
    title: String,
    category: String,
    difficulty: i16,
    my_logs: i64,
    solved: bool,
    joined_at: String,
}

#[derive(Serialize, FromRow)]
struct Authored {
    id: i64,
    title: String,
    category: String,
    difficulty: i16,
    participant_count: i64,
    solved_count: i64,
    created_at: String,
}

#[derive(Serialize, FromRow)]
struct Award {
    id: i64,
    title: String,
    event: String,
    awarded_on: String,
}

#[derive(Serialize)]
struct Profile {
    #[serde(flatten)]
    member: Member,
    challenges: Vec<Joined>,
    authored: Vec<Authored>,
    logs: Vec<LogItem>,
    is_me: bool,
    awards: Vec<Award>,
}

async fn profile(
    State(s): State<AppState>,
    Viewer(viewer): Viewer,
    Path(login_id): Path<String>,
) -> ApiResult<Profile> {
    let member: Member = sqlx::query_as(concat!(
        "SELECT id, login_id, display_name, role, bio, github, website, graduation_year, ",
        iso!("created_at"),
        " AS created_at FROM members WHERE login_id = $1"
    ))
    .bind(&login_id)
    .fetch_optional(&s.db)
    .await?
    .ok_or(AppError::NotFound)?;
    let challenges = sqlx::query_as(concat!(
        "SELECT c.id, c.title, c.category, ",
        level!(),
        " AS difficulty,
                count(l.id) AS my_logs,
                EXISTS (SELECT 1 FROM challenge_solvers s WHERE s.challenge_id = c.id AND s.member_id = $1) AS solved, ",
        iso!("p.joined_at"),
        " AS joined_at
         FROM participations p
         JOIN challenges c ON c.id = p.challenge_id
         LEFT JOIN logs l ON l.challenge_id = c.id AND l.author_id = p.member_id
         WHERE p.member_id = $1 AND c.author_id <> p.member_id
         GROUP BY c.id, p.joined_at
         ORDER BY p.joined_at DESC"
    ))
    .bind(member.id)
    .fetch_all(&s.db)
    .await?;
    let authored = sqlx::query_as(concat!(
        "SELECT c.id, c.title, c.category, ",
        level!(),
        " AS difficulty,
                (SELECT count(*) FROM participations p WHERE p.challenge_id = c.id) AS participant_count,
                (SELECT count(*) FROM challenge_solvers s WHERE s.challenge_id = c.id) AS solved_count, ",
        iso!("c.created_at"),
        " AS created_at FROM challenges c WHERE c.author_id = $1 ORDER BY c.created_at DESC"
    ))
    .bind(member.id)
    .fetch_all(&s.db)
    .await?;
    let mut logs: Vec<LogItem> = sqlx::query_as(log_items!(
        "WHERE l.author_id = $1 ORDER BY l.created_at DESC LIMIT 100"
    ))
    .bind(member.id)
    .fetch_all(&s.db)
    .await?;
    super::access::Access::load(&s.db, viewer.as_ref())
        .await?
        .mark(&mut logs);
    let awards = sqlx::query_as(
        "SELECT a.id, a.title, a.event, to_char(a.awarded_on, 'YYYY-MM-DD') AS awarded_on
         FROM awards a JOIN award_members am ON am.award_id = a.id
         WHERE am.member_id = $1 ORDER BY a.awarded_on DESC, a.id DESC",
    )
    .bind(member.id)
    .fetch_all(&s.db)
    .await?;
    let is_me = viewer.is_some_and(|v| v.id == member.id);
    Ok(Json(Profile {
        member,
        challenges,
        authored,
        logs,
        is_me,
        awards,
    }))
}
