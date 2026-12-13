//! 세션과 권한.
//! - 세션 토큰은 DB(pgcrypto)에서 32바이트 난수로 만들고, 쿠키에는 원문을, DB에는 sha256만 둔다.
//! - CSRF: 쿠키는 SameSite=Lax이고, 상태를 바꾸는 API 요청은 사용자 정의 헤더(x-log-study)를
//!   반드시 달아야 한다. 다른 사이트의 폼이나 단순 요청은 이 헤더를 붙일 수 없다.

use std::time::Duration;
#[cfg(test)]
use std::time::Instant;

use axum::{
    extract::{FromRequestParts, Request},
    http::{HeaderMap, Method, header, request::Parts},
    middleware::Next,
    response::Response,
};
use serde::Serialize;
use sqlx::{FromRow, PgConnection, PgPool};

use crate::{AppState, error::AppError};

const COOKIE: &str = "sid";
const SESSION_DAYS: i32 = 30;
pub const CSRF_HEADER: &str = "x-log-study";

const MAX_FAILURES: u32 = 8;
const FAILURE_WINDOW: Duration = Duration::from_secs(600);

/// 존재하지 않는 ID로 로그인할 때도 같은 시간만큼 해시를 계산하려고 쓰는 값
pub const DUMMY_HASH: &str = "$2a$10$CQUS/EyXdD1Z0wEYXIKh5.dSjCLPCrsXlrDUvDDZlO49GqQFlzbvO";

#[derive(Clone, Serialize, FromRow)]
pub struct User {
    pub id: i64,
    pub login_id: String,
    pub display_name: String,
    pub role: String,
    #[serde(rename = "standing", serialize_with = "crate::standing::serialize")]
    pub graduation_year: Option<i32>,
}

impl User {
    pub fn is_admin(&self) -> bool {
        self.role == "admin"
    }
    pub fn require_admin(&self) -> Result<(), AppError> {
        if self.is_admin() {
            Ok(())
        } else {
            Err(AppError::Forbidden)
        }
    }

    pub fn require_edit(&self, author_id: i64) -> Result<(), AppError> {
        if self.can_edit(author_id) {
            Ok(())
        } else {
            Err(AppError::Forbidden)
        }
    }

    /// 글쓴이 본인이거나 운영진이면 고칠 수 있다.
    pub fn can_edit(&self, author_id: i64) -> bool {
        self.id == author_id || self.is_admin()
    }
}

/// 로그인한 회원. 로그인하지 않았으면 401.
pub struct Auth(pub User);

/// 로그인했을 수도 있는 방문자.
pub struct Viewer(pub Option<User>);

pub fn session_token(headers: &HeaderMap) -> Option<&str> {
    headers
        .get_all(header::COOKIE)
        .iter()
        .filter_map(|v| v.to_str().ok())
        .flat_map(|v| v.split(';'))
        .filter_map(|kv| kv.trim().split_once('='))
        .find(|(k, _)| *k == COOKIE)
        .map(|(_, v)| v)
        .filter(|t| t.len() == 64 && t.bytes().all(|b| b.is_ascii_hexdigit()))
}

impl FromRequestParts<AppState> for Viewer {
    type Rejection = AppError;

    async fn from_request_parts(parts: &mut Parts, state: &AppState) -> Result<Self, AppError> {
        let Some(token) = session_token(&parts.headers) else {
            return Ok(Viewer(None));
        };
        let user = sqlx::query_as(
            "SELECT m.id, m.login_id, m.display_name, m.role, m.graduation_year
             FROM sessions s JOIN members m ON m.id = s.member_id
             WHERE s.token_hash = digest($1::text, 'sha256') AND s.expires_at > now()",
        )
        .bind(token)
        .fetch_optional(&state.db)
        .await?;
        Ok(Viewer(user))
    }
}

impl FromRequestParts<AppState> for Auth {
    type Rejection = AppError;

    async fn from_request_parts(parts: &mut Parts, state: &AppState) -> Result<Self, AppError> {
        Viewer::from_request_parts(parts, state)
            .await?
            .0
            .map(Auth)
            .ok_or(AppError::Unauthorized)
    }
}

/// 새 세션을 만들고 쿠키에 넣을 토큰을 돌려준다. 만료된 세션도 이때 치운다.
pub async fn start_session(conn: &mut PgConnection, member_id: i64) -> Result<String, sqlx::Error> {
    sqlx::query("DELETE FROM sessions WHERE expires_at < now()")
        .execute(&mut *conn)
        .await?;
    let token: String = sqlx::query_scalar("SELECT encode(gen_random_bytes(32), 'hex')")
        .fetch_one(&mut *conn)
        .await?;
    sqlx::query(
        "INSERT INTO sessions (token_hash, member_id, expires_at)
         VALUES (digest($1::text, 'sha256'), $2, now() + make_interval(days => $3))",
    )
    .bind(&token)
    .bind(member_id)
    .bind(SESSION_DAYS)
    .execute(&mut *conn)
    .await?;
    Ok(token)
}

pub async fn end_session(db: &PgPool, token: &str) -> Result<(), sqlx::Error> {
    sqlx::query("DELETE FROM sessions WHERE token_hash = digest($1::text, 'sha256')")
        .bind(token)
        .execute(db)
        .await?;
    Ok(())
}

pub fn session_cookie(token: &str, secure: bool) -> String {
    let max_age = i64::from(SESSION_DAYS) * 86_400;
    let secure = if secure { "; Secure" } else { "" };
    format!("{COOKIE}={token}; Path=/; HttpOnly; SameSite=Lax; Max-Age={max_age}{secure}")
}

pub fn cleared_cookie(secure: bool) -> String {
    let secure = if secure { "; Secure" } else { "" };
    format!("{COOKIE}=; Path=/; HttpOnly; SameSite=Lax; Max-Age=0{secure}")
}

/// 상태를 바꾸는 요청에 CSRF 헤더가 없으면 막는다.
pub async fn csrf_guard(req: Request, next: Next) -> Result<Response, AppError> {
    let safe = matches!(*req.method(), Method::GET | Method::HEAD | Method::OPTIONS);
    if !safe && !req.headers().contains_key(CSRF_HEADER) {
        return Err(AppError::Forbidden);
    }
    Ok(next.run(req).await)
}

/// ID별 로그인 실패를 센다. 10분 안에 8번 틀리면 잠근다.
pub fn check_login_allowed(state: &AppState, login_id: &str) -> Result<(), AppError> {
    crate::rate_limit::reserve(
        &state.login_failures,
        login_id.to_string(),
        MAX_FAILURES,
        FAILURE_WINDOW,
    )
}

pub fn clear_login_failures(state: &AppState, login_id: &str) {
    state
        .login_failures
        .lock()
        .unwrap_or_else(|e| e.into_inner())
        .remove(login_id);
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn cookie_parser_matches_exact_name_across_cookie_headers() {
        let token = "ab".repeat(32);
        let mut headers = HeaderMap::new();
        headers.append(header::COOKIE, "other_sid=bad; x=1".parse().unwrap());
        headers.append(
            header::COOKIE,
            format!("theme=dark; sid={token}; other=x=y")
                .parse()
                .unwrap(),
        );
        assert_eq!(session_token(&headers), Some(token.as_str()));
        headers.insert(header::COOKIE, "sid=invalid".parse().unwrap());
        assert_eq!(session_token(&headers), None);
    }

    #[tokio::test]
    async fn attempts_are_reserved_before_verification_and_expire() {
        let state = AppState {
            db: sqlx::postgres::PgPoolOptions::new()
                .connect_lazy("postgres:///unused")
                .unwrap(),
            secure_cookies: false,
            unfurl_rates: Default::default(),
            reset_rates: Default::default(),
            login_failures: Default::default(),
            discord: None,
        };
        std::thread::scope(|scope| {
            let handles: Vec<_> = (0..32)
                .map(|_| scope.spawn(|| check_login_allowed(&state, "alice").is_ok()))
                .collect();
            assert_eq!(
                handles
                    .into_iter()
                    .map(|h| u32::from(h.join().unwrap()))
                    .sum::<u32>(),
                MAX_FAILURES
            );
        });
        state.login_failures.lock().unwrap().insert(
            "alice".into(),
            (MAX_FAILURES, Instant::now() - FAILURE_WINDOW),
        );
        assert!(check_login_allowed(&state, "alice").is_ok());
        clear_login_failures(&state, "alice");
        assert!(check_login_allowed(&state, "alice").is_ok());
    }
}
