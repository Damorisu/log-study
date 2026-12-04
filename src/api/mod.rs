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

/// 로그 목록 공통 SELECT. 뒤에 WHERE·ORDER BY를 이어 붙인다(모두 리터럴, 값은 바인딩).
macro_rules! log_items {
    ($rest:literal) => {
        concat!(
            "SELECT l.id, l.challenge_id, c.title AS challenge_title, l.title, l.status,
                    m.login_id AS author_login, m.display_name AS author, m.graduation_year, ",
            iso!("l.created_at"),
            " AS created_at
             FROM logs l JOIN challenges c ON c.id = l.challenge_id JOIN members m ON m.id = l.author_id ",
            $rest
        )
    };
}

mod account;
mod challenges;
mod chronicle;
mod logs;
mod members;
mod notices;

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
        .merge(account::router())
        .merge(members::router())
        .merge(notices::router())
        .merge(challenges::router())
        .merge(logs::router())
        .merge(chronicle::router())
        .layer(middleware::from_fn(csrf_guard))
}

#[derive(Serialize, FromRow)]
pub struct LogItem {
    id: i64,
    challenge_id: i64,
    challenge_title: String,
    title: String,
    status: String,
    author_login: String,
    author: String,
    #[serde(rename = "standing", serialize_with = "crate::standing::serialize")]
    graduation_year: Option<i32>,
    created_at: String,
}

#[derive(Serialize)]
pub struct Id {
    id: i64,
}

/// 앞뒤 공백을 걷어 내고 길이(글자 수)를 확인한다.
pub fn text(value: &str, field: &str, min: usize, max: usize) -> Result<String, AppError> {
    let v = value.trim();
    let n = v.chars().count();
    if n == 0 && min > 0 {
        return Err(bad(format!("{field}을(를) 입력하세요.")));
    }
    if n < min || n > max {
        return Err(bad(format!("{field}은(는) {min}~{max}자로 입력하세요.")));
    }
    Ok(v.to_string())
}

/// 비어 있거나 http(s) 주소여야 한다.
pub fn url(value: &str, field: &str) -> Result<String, AppError> {
    let v = text(value, field, 0, 200)?;
    if v.is_empty() || v.starts_with("https://") || v.starts_with("http://") {
        Ok(v)
    } else {
        Err(bad(format!(
            "{field}은(는) https://로 시작하는 주소로 입력하세요."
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
