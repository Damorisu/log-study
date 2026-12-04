//! 기수 연대기: 이미 받은 기수와 다음에 받을 기수 하나까지의 활동량.
//! 첫 기수가 붙기 전에는 1기(지금의 3학년)만 나온다.

use axum::{Json, Router, extract::State, routing::get};
use serde::Serialize;
use sqlx::FromRow;

use crate::{AppState, error::ApiResult, standing};

pub fn router() -> Router<AppState> {
    Router::new().route("/chronicle", get(chronicle))
}

#[derive(FromRow)]
struct Counts {
    graduation_year: i32,
    members: i64,
    logs: i64,
    solved: i64,
}

#[derive(Serialize)]
struct Cohort {
    cohort: i32,
    /// 이 해 1월에 기수가 붙는다.
    year: i32,
    assigned: bool,
    members: i64,
    logs: i64,
    solved: i64,
}

#[derive(Serialize)]
struct Chronicle {
    this_year: i32,
    cohorts: Vec<Cohort>,
}

async fn chronicle(State(s): State<AppState>) -> ApiResult<Chronicle> {
    let this_year = standing::seoul_year();
    let first = standing::first_cohort_year();
    let assigned = (this_year - first + 1).max(0);
    let shown: Vec<i32> = (1..=assigned + 1).collect();
    let years: Vec<i32> = shown.iter().map(|&c| standing::cohort_year(c)).collect();

    let counts: Vec<Counts> = sqlx::query_as(
        "SELECT m.graduation_year,
                count(DISTINCT m.id) AS members,
                count(l.id) AS logs,
                count(l.id) FILTER (WHERE l.status = 'solved') AS solved
         FROM members m LEFT JOIN logs l ON l.author_id = m.id
         WHERE m.graduation_year = ANY($1)
         GROUP BY m.graduation_year",
    )
    .bind(&years)
    .fetch_all(&s.db)
    .await?;

    let cohorts = shown
        .into_iter()
        .zip(years)
        .map(|(cohort, year)| {
            let c = counts.iter().find(|c| c.graduation_year == year);
            Cohort {
                cohort,
                year,
                assigned: this_year >= year,
                members: c.map_or(0, |c| c.members),
                logs: c.map_or(0, |c| c.logs),
                solved: c.map_or(0, |c| c.solved),
            }
        })
        .collect();
    Ok(Json(Chronicle { this_year, cohorts }))
}
