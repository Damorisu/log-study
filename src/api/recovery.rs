use std::time::Duration;

use axum::{
    Json, Router,
    extract::{Path, State},
    http::{HeaderMap, header::SET_COOKIE},
    response::IntoResponse,
    routing::{get, post},
};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;

use super::{
    Id,
    account::{login_id, password},
    text,
};
use crate::{
    AppState,
    auth::{self, Auth, User},
    error::{ApiResult, AppError, bad},
};

const PENDING_DAYS: i32 = 3;
const APPROVED_HOURS: i32 = 24;
const CLIENT_HOURLY_LIMIT: u32 = 10;
const OPEN_LIMIT: i64 = 50;

macro_rules! status_column {
    () => {
        "CASE WHEN r.status IN ('pending', 'approved') AND r.expires_at <= now() THEN 'expired' ELSE r.status END AS status"
    };
}

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/auth/password-resets", post(request))
        .route("/auth/password-resets/status", post(status))
        .route("/auth/password-resets/complete", post(complete))
        .route("/admin/password-resets", get(list))
        .route("/admin/password-resets/{id}/{decision}", post(decide))
}

fn token(raw: &str) -> Result<&str, AppError> {
    if raw.len() == 64 && raw.bytes().all(|b| b.is_ascii_hexdigit()) {
        Ok(raw)
    } else {
        Err(AppError::NotFound)
    }
}

pub async fn pending_count(
    db: impl sqlx::Executor<'_, Database = sqlx::Postgres>,
) -> Result<i64, sqlx::Error> {
    sqlx::query_scalar(
        "SELECT count(*) FROM password_resets WHERE status = 'pending' AND expires_at > now()",
    )
    .fetch_one(db)
    .await
}

#[derive(Deserialize)]
struct RequestIn {
    login_id: String,
    note: String,
}

#[derive(Serialize)]
struct Ticket {
    token: String,
    code: String,
    expires_at: String,
}

fn client_key(headers: &HeaderMap) -> String {
    headers
        .get("x-forwarded-for")
        .and_then(|value| value.to_str().ok())
        .and_then(|value| value.rsplit(',').next())
        .map(str::trim)
        .filter(|ip| !ip.is_empty())
        .unwrap_or("direct")
        .to_owned()
}

async fn request(
    State(s): State<AppState>,
    headers: HeaderMap,
    Json(input): Json<RequestIn>,
) -> ApiResult<Ticket> {
    crate::rate_limit::reserve(
        &s.reset_rates,
        client_key(&headers),
        CLIENT_HOURLY_LIMIT,
        Duration::from_secs(3600),
    )?;
    let id = login_id(&input.login_id)?;
    let note = text(&input.note, "메모", 0, 200)?;
    let mut tx = s.db.begin().await?;
    let member: Option<(i64, String)> = sqlx::query_as(
        "SELECT id, role FROM members WHERE login_id = $1 AND password_hash <> '!' FOR UPDATE",
    )
    .bind(&id)
    .fetch_optional(&mut *tx)
    .await?;
    let Some((member_id, role)) = member else {
        return Err(bad("없는 ID입니다."));
    };
    if role == "admin" {
        return Err(bad("운영진 계정의 비밀번호는 서버에서 바꿉니다."));
    }
    let open = pending_count(&mut *tx).await?;
    if open >= OPEN_LIMIT {
        return Err(AppError::TooManyRequests);
    }
    let (token, code): (String, String) = sqlx::query_as(
        "SELECT encode(gen_random_bytes(32), 'hex'),
                (SELECT string_agg(substr('ABCDEFGHJKLMNPQRSTUVWXYZ23456789', get_byte(r.b, i) % 32 + 1, 1), '' ORDER BY i)
                 FROM (SELECT gen_random_bytes(6) AS b) r, generate_series(0, 5) i)",
    )
    .fetch_one(&mut *tx)
    .await?;
    let expires_at: String = sqlx::query_scalar(concat!(
        "INSERT INTO password_resets (member_id, token_hash, code, note, expires_at)
         VALUES ($1, digest($2::text, 'sha256'), $3, $4, now() + make_interval(days => $5))
         RETURNING ",
        iso!("expires_at")
    ))
    .bind(member_id)
    .bind(&token)
    .bind(&code)
    .bind(note)
    .bind(PENDING_DAYS)
    .fetch_one(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(Json(Ticket {
        token,
        code,
        expires_at,
    }))
}

#[derive(Deserialize)]
struct TokenIn {
    token: String,
}

#[derive(Serialize, FromRow)]
struct Status {
    status: String,
    login_id: String,
    code: String,
    expires_at: String,
}

async fn status(State(s): State<AppState>, Json(input): Json<TokenIn>) -> ApiResult<Status> {
    let token = token(&input.token)?;
    sqlx::query_as(concat!(
        "SELECT ",
        status_column!(),
        ", m.login_id, r.code, ",
        iso!("r.expires_at"),
        " AS expires_at
         FROM password_resets r JOIN members m ON m.id = r.member_id
         WHERE r.token_hash = digest($1::text, 'sha256')"
    ))
    .bind(token)
    .fetch_optional(&s.db)
    .await?
    .map(Json)
    .ok_or(AppError::NotFound)
}

#[derive(Deserialize)]
struct CompleteIn {
    token: String,
    password: String,
}

async fn complete(
    State(s): State<AppState>,
    Json(input): Json<CompleteIn>,
) -> Result<impl IntoResponse, AppError> {
    let token = token(&input.token)?;
    let new = password(&input.password)?;
    let mut tx = s.db.begin().await?;
    sqlx::query(
        "SELECT id FROM members
         WHERE id = (SELECT member_id FROM password_resets WHERE token_hash = digest($1::text, 'sha256'))
         FOR UPDATE",
    )
    .bind(token)
    .execute(&mut *tx)
    .await?;
    let member_id: Option<i64> = sqlx::query_scalar(
        "UPDATE password_resets SET status = 'done'
         WHERE token_hash = digest($1::text, 'sha256') AND status = 'approved' AND expires_at > clock_timestamp()
         RETURNING member_id",
    )
    .bind(token)
    .fetch_optional(&mut *tx)
    .await?;
    let Some(member_id) = member_id else {
        return Err(bad("승인된 요청이 아니거나 기한이 지났습니다."));
    };
    sqlx::query(
        "UPDATE password_resets SET status = 'canceled'
         WHERE member_id = $1 AND status IN ('pending', 'approved')",
    )
    .bind(member_id)
    .execute(&mut *tx)
    .await?;
    let user: User = sqlx::query_as(
        "UPDATE members SET password_hash = crypt($2, gen_salt('bf', 10))
         WHERE id = $1 AND role = 'member'
         RETURNING id, login_id, display_name, role, graduation_year",
    )
    .bind(member_id)
    .bind(new)
    .fetch_optional(&mut *tx)
    .await?
    .ok_or(AppError::Forbidden)?;
    sqlx::query("DELETE FROM sessions WHERE member_id = $1")
        .bind(member_id)
        .execute(&mut *tx)
        .await?;
    let session = auth::start_session(&mut tx, member_id).await?;
    tx.commit().await?;
    auth::clear_login_failures(&s, &user.login_id);
    Ok((
        [(SET_COOKIE, auth::session_cookie(&session, s.secure_cookies))],
        Json(user),
    ))
}

#[derive(Serialize, FromRow)]
struct Request {
    id: i64,
    login_id: String,
    display_name: String,
    #[serde(rename = "standing", serialize_with = "crate::standing::serialize")]
    graduation_year: Option<i32>,
    note: String,
    code: String,
    status: String,
    created_at: String,
    decided_at: Option<String>,
    decided_by: Option<String>,
    expires_at: String,
}

async fn list(State(s): State<AppState>, Auth(user): Auth) -> ApiResult<Vec<Request>> {
    if !user.is_admin() {
        return Err(AppError::Forbidden);
    }
    let rows = sqlx::query_as(concat!(
        "SELECT r.id, m.login_id, m.display_name, m.graduation_year, r.note, r.code, ",
        status_column!(),
        ", ",
        iso!("r.created_at"),
        " AS created_at, ",
        iso!("r.decided_at"),
        " AS decided_at, d.display_name AS decided_by, ",
        iso!("r.expires_at"),
        " AS expires_at
         FROM password_resets r
         JOIN members m ON m.id = r.member_id
         LEFT JOIN members d ON d.id = r.decided_by
         ORDER BY (r.status = 'pending' AND r.expires_at > now()) DESC, r.created_at DESC
         LIMIT 50"
    ))
    .fetch_all(&s.db)
    .await?;
    Ok(Json(rows))
}

async fn decide(
    State(s): State<AppState>,
    Auth(user): Auth,
    Path((id, decision)): Path<(i64, String)>,
) -> ApiResult<Id> {
    if !user.is_admin() {
        return Err(AppError::Forbidden);
    }
    let status = match decision.as_str() {
        "approve" => "approved",
        "reject" => "rejected",
        _ => return Err(AppError::NotFound),
    };
    let updated = sqlx::query(
        "UPDATE password_resets
         SET status = $2, decided_at = now(), decided_by = $3,
             expires_at = CASE WHEN $2 = 'approved' THEN clock_timestamp() + make_interval(hours => $4) ELSE expires_at END
         WHERE id = $1 AND status = 'pending' AND expires_at > clock_timestamp()",
    )
    .bind(id)
    .bind(status)
    .bind(user.id)
    .bind(APPROVED_HOURS)
    .execute(&s.db)
    .await?;
    if updated.rows_affected() == 0 {
        return Err(AppError::Conflict(
            "이미 처리했거나 기한이 지난 요청입니다.".into(),
        ));
    }
    Ok(Json(Id { id }))
}

#[cfg(test)]
mod tests {
    #[test]
    fn tokens_must_be_64_hex_characters() {
        assert!(super::token(&"ab".repeat(32)).is_ok());
        for bad in ["", "abc", &"g".repeat(64), &"a".repeat(65)] {
            assert!(super::token(bad).is_err());
        }
    }

    #[test]
    fn client_key_uses_the_address_added_by_the_proxy() {
        let mut headers = axum::http::HeaderMap::new();
        assert_eq!(super::client_key(&headers), "direct");
        headers.insert("x-forwarded-for", "10.0.0.1, 203.0.113.7".parse().unwrap());
        assert_eq!(super::client_key(&headers), "203.0.113.7");
        headers.insert("x-forwarded-for", " ".parse().unwrap());
        assert_eq!(super::client_key(&headers), "direct");
    }
}
