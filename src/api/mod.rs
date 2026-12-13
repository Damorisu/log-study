//! JSON API. 기능 하나가 파일 하나다. 새 기능은 파일을 만들고 router()에 merge 한 줄을 더한다.

/// 시각은 모두 UTC ISO-8601 문자열로 내보낸다. 표시는 브라우저가 한다.
macro_rules! iso {
    ($col:literal) => {
        concat!(
            "to_char(",
            $col,
            " AT TIME ZONE 'UTC', 'YYYY-MM-DD\"T\"HH24:MI:SS\"Z\"')"
        )
    };
}

macro_rules! comment_count {
    ($col:literal, $id:literal) => {
        concat!(
            "(SELECT count(*) FROM comments cm WHERE cm.",
            $col,
            " = ",
            $id,
            " AND cm.deleted_at IS NULL) AS comment_count"
        )
    };
}

/// 로그 목록 공통 SELECT. 뒤에 WHERE·ORDER BY를 이어 붙인다(모두 리터럴, 값은 바인딩).
macro_rules! log_items {
    ($rest:literal) => {
        concat!(
            "SELECT l.id, l.challenge_id, c.title AS challenge_title, l.title, l.status, l.author_id,
                    m.login_id AS author_login, m.display_name AS author, m.graduation_year, ",
            iso!("l.created_at"),
            " AS created_at, ",
            comment_count!("log_id", "l.id"),
            "
             FROM logs l JOIN challenges c ON c.id = l.challenge_id JOIN members m ON m.id = l.author_id ",
            $rest
        )
    };
}

macro_rules! counted_votes {
    () => {
        "FROM difficulty_votes v JOIN challenge_solvers s ON s.challenge_id = v.challenge_id AND s.member_id = v.member_id
         WHERE v.challenge_id = c.id"
    };
}

macro_rules! level {
    () => {
        concat!(
            "COALESCE((SELECT round(avg(v.level))::smallint ",
            counted_votes!(),
            "), c.difficulty)"
        )
    };
}

mod access;
mod account;
mod awards;
mod challenges;
mod chronicle;
mod comments;
mod logs;
mod members;
mod notices;
mod recovery;
mod unfurl;
mod uploads;

use axum::{Router, middleware};
use serde::Serialize;
use sqlx::FromRow;

use crate::{
    AppState,
    auth::csrf_guard,
    error::{AppError, bad},
};

pub fn router() -> Router<AppState> {
    Router::new()
        .merge(uploads::router())
        .merge(unfurl::router())
        .merge(comments::router())
        .merge(account::router())
        .merge(recovery::router())
        .merge(awards::router())
        .merge(members::router())
        .merge(notices::router())
        .merge(challenges::router())
        .merge(logs::router())
        .merge(chronicle::router())
        .layer(middleware::from_fn(csrf_guard))
}

#[derive(Serialize, FromRow)]
pub struct LogItem {
    comment_count: i64,
    id: i64,
    challenge_id: i64,
    challenge_title: String,
    title: String,
    status: String,
    #[serde(skip)]
    author_id: i64,
    author_login: String,
    author: String,
    #[serde(rename = "standing", serialize_with = "crate::standing::serialize")]
    graduation_year: Option<i32>,
    created_at: String,
    #[sqlx(default)]
    locked: bool,
}

#[derive(Serialize)]
pub struct Id {
    id: i64,
}

/// 앞뒤 공백을 걷어 내고 길이(글자 수)를 확인한다.
pub fn text(value: &str, field: &str, min: usize, max: usize) -> Result<String, AppError> {
    let v = value.trim();
    let n = v.chars().count();
    let consonant = field.chars().last().is_some_and(|c| {
        ('가'..='힣').contains(&c) && !(c as u32 - '가' as u32).is_multiple_of(28)
    });
    let object = if consonant { "을" } else { "를" };
    let topic = if consonant { "은" } else { "는" };
    if n == 0 && min > 0 {
        return Err(bad(format!("{field}{object} 입력하세요.")));
    }
    if n < min || n > max {
        return Err(bad(format!("{field}{topic} {min}~{max}자로 입력하세요.")));
    }
    Ok(v.to_string())
}

/// 비어 있거나 http(s) 주소여야 한다.
pub fn url(value: &str, field: &str, max: usize) -> Result<String, AppError> {
    let v = text(value, field, 0, max)?;
    if v.is_empty() || v.starts_with("https://") || v.starts_with("http://") {
        Ok(v)
    } else {
        Err(bad(format!(
            "{field}: https://로 시작하는 주소로 입력하세요."
        )))
    }
}

pub const STATUSES: [&str; 3] = ["doing", "solved", "stuck"];

pub fn status(value: &str) -> Result<String, AppError> {
    if STATUSES.contains(&value) {
        Ok(value.to_string())
    } else {
        Err(bad("상태는 진행 중, 해결, 막힘 중 하나입니다."))
    }
}

const CATEGORIES: [(&str, &str); 9] = [
    ("algorithm", "알고리즘"),
    ("implementation", "구현"),
    ("math", "수학"),
    ("ai", "AI"),
    ("web", "웹"),
    ("systems", "시스템"),
    ("security", "보안"),
    ("data", "데이터"),
    ("etc", "기타"),
];

pub fn category_name(category: &str) -> Option<&'static str> {
    CATEGORIES
        .iter()
        .find_map(|&(code, name)| (code == category).then_some(name))
}

#[cfg(test)]
mod tests {
    #[test]
    fn korean_object_particles() {
        for (field, expected) in [
            ("제목", "제목을 입력하세요."),
            ("댓글", "댓글을 입력하세요."),
            ("소개", "소개를 입력하세요."),
        ] {
            match super::text("", field, 1, 10) {
                Err(crate::error::AppError::BadRequest(message)) => assert_eq!(message, expected),
                _ => panic!("expected validation error"),
            }
        }
    }
    #[test]
    fn routes_can_be_merged() {
        let _ = super::router();
    }
}
