//! 가입·로그인·로그아웃과 내 정보. 가입은 ID, 비밀번호, 학년만 받는다.

use axum::{
    Json, Router,
    extract::State,
    http::{HeaderMap, header::SET_COOKIE},
    response::IntoResponse,
    routing::{get, post, put},
};
use serde::{Deserialize, Serialize};
use sqlx::FromRow;

use super::{text, url};
use crate::{
    AppState,
    auth::{self, Auth, DUMMY_HASH, User, Viewer},
    error::{ApiResult, AppError, bad},
    standing::{self, Standing},
};

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/auth/signup", post(signup))
        .route("/auth/login", post(login))
        .route("/auth/logout", post(logout))
        .route("/me", get(me).patch(update_me))
        .route("/me/password", put(change_password))
}

pub(super) fn login_id(raw: &str) -> Result<String, AppError> {
    let id = raw.trim().to_ascii_lowercase();
    let ok = (3..=20).contains(&id.len())
        && id
            .bytes()
            .all(|b| b.is_ascii_lowercase() || b.is_ascii_digit() || b == b'_');
    if ok {
        Ok(id)
    } else {
        Err(bad("ID는 영문 소문자, 숫자, _로 3~20자입니다."))
    }
}

pub(super) fn password(raw: &str) -> Result<&str, AppError> {
    // bcrypt는 72바이트까지만 쓴다.
    if raw.chars().count() >= 8 && raw.len() <= 72 && !raw.contains('\0') {
        Ok(raw)
    } else {
        Err(bad("비밀번호는 8자 이상, 72바이트 이하로 입력하세요."))
    }
}

fn grade(g: i32) -> Result<i32, AppError> {
    if (1..=3).contains(&g) {
        Ok(g)
    } else {
        Err(bad("학년은 1, 2, 3 중 하나입니다."))
    }
}

#[derive(Deserialize)]
struct SignupIn {
    login_id: String,
    password: String,
    grade: i32,
}

async fn signup(
    State(s): State<AppState>,
    Json(input): Json<SignupIn>,
) -> Result<impl IntoResponse, AppError> {
    let id = login_id(&input.login_id)?;
    let pw = password(&input.password)?;
    let grad = standing::graduation_year(grade(input.grade)?, standing::seoul_year());
    let user: User = sqlx::query_as(
        "INSERT INTO members (login_id, password_hash, display_name, graduation_year)
         VALUES ($1, crypt($2, gen_salt('bf', 10)), $1, $3)
         RETURNING id, login_id, display_name, role, graduation_year",
    )
    .bind(&id)
    .bind(pw)
    .bind(grad)
    .fetch_one(&s.db)
    .await
    .map_err(|e| match &e {
        sqlx::Error::Database(d) if d.is_unique_violation() => {
            AppError::Conflict("이미 쓰고 있는 ID입니다.".into())
        }
        _ => e.into(),
    })?;
    let token = auth::start_session(&mut *s.db.acquire().await?, user.id).await?;
    Ok((
        [(SET_COOKIE, auth::session_cookie(&token, s.secure_cookies))],
        Json(user),
    ))
}

#[derive(Deserialize)]
struct LoginIn {
    login_id: String,
    password: String,
}

async fn login(
    State(s): State<AppState>,
    Json(input): Json<LoginIn>,
) -> Result<impl IntoResponse, AppError> {
    let id = login_id(&input.login_id)?;
    auth::check_login_allowed(&s, &id)?;
    let wrong = || bad("ID 또는 비밀번호가 맞지 않습니다.");
    if input.password.len() > 72 || input.password.contains('\0') {
        return Err(wrong());
    }
    let found: Option<(i64, bool)> = sqlx::query_as(
        "SELECT id, password_hash = crypt($2, password_hash)
         FROM members WHERE login_id = $1 AND password_hash <> '!'",
    )
    .bind(&id)
    .bind(&input.password)
    .fetch_optional(&s.db)
    .await?;
    let member_id = match found {
        Some((member_id, true)) => member_id,
        Some(_) => {
            return Err(wrong());
        }
        None => {
            // 없는 ID도 같은 시간이 걸리게 해서 ID 존재 여부를 숨긴다.
            sqlx::query("SELECT crypt($1, $2)")
                .bind(&input.password)
                .bind(DUMMY_HASH)
                .execute(&s.db)
                .await?;
            return Err(wrong());
        }
    };
    auth::clear_login_failures(&s, &id);
    let user: User = sqlx::query_as(
        "SELECT id, login_id, display_name, role, graduation_year FROM members WHERE id = $1",
    )
    .bind(member_id)
    .fetch_one(&s.db)
    .await?;
    let token = auth::start_session(&mut *s.db.acquire().await?, member_id).await?;
    Ok((
        [(SET_COOKIE, auth::session_cookie(&token, s.secure_cookies))],
        Json(user),
    ))
}

async fn logout(
    State(s): State<AppState>,
    headers: HeaderMap,
) -> Result<impl IntoResponse, AppError> {
    if let Some(token) = auth::session_token(&headers) {
        auth::end_session(&s.db, token).await?;
    }
    Ok((
        [(SET_COOKIE, auth::cleared_cookie(s.secure_cookies))],
        Json(serde_json::json!({ "ok": true })),
    ))
}

/// 내 정보: 프로필 편집 화면에 필요한 값까지.
#[derive(Serialize, FromRow)]
struct Me {
    id: i64,
    login_id: String,
    display_name: String,
    role: String,
    bio: String,
    github: String,
    website: String,
    #[serde(rename = "standing", serialize_with = "crate::standing::serialize")]
    graduation_year: Option<i32>,
    #[sqlx(skip)]
    #[serde(skip_serializing_if = "Option::is_none")]
    pending_resets: Option<i64>,
    #[sqlx(skip)]
    pending_invites: i64,
}

macro_rules! me_columns {
    () => {
        "id, login_id, display_name, role, bio, github, website, graduation_year"
    };
}

async fn me(State(s): State<AppState>, Viewer(user): Viewer) -> ApiResult<Option<Me>> {
    let Some(user) = user else {
        return Ok(Json(None));
    };
    let mut me: Me = sqlx::query_as(concat!(
        "SELECT ",
        me_columns!(),
        " FROM members WHERE id = $1"
    ))
    .bind(user.id)
    .fetch_one(&s.db)
    .await?;
    if user.is_admin() {
        me.pending_resets = Some(super::recovery::pending_count(&s.db).await?);
    }
    me.pending_invites = super::logs::pending_invites(&s.db, user.id).await?;
    Ok(Json(Some(me)))
}

#[derive(Deserialize)]
struct MeIn {
    display_name: String,
    bio: String,
    github: String,
    website: String,
    /// 기수를 받기 전에만 바꿀 수 있다.
    grade: Option<i32>,
}

async fn update_me(
    State(s): State<AppState>,
    Auth(user): Auth,
    Json(input): Json<MeIn>,
) -> ApiResult<Me> {
    let display_name = text(&input.display_name, "이름", 1, 30)?;
    let bio = text(&input.bio, "소개", 0, 500)?;
    let github = url(&input.github, "GitHub 주소", 200)?;
    let website = url(&input.website, "웹사이트 주소", 200)?;
    let this_year = standing::seoul_year();
    let graduation_year = match (input.grade, user.graduation_year) {
        (Some(g), Some(current)) => {
            if let Standing::Cohort(_) =
                standing::standing(current, this_year, standing::first_cohort_year())
            {
                return Err(bad("기수를 받은 뒤에는 학년을 바꿀 수 없습니다."));
            }
            Some(standing::graduation_year(grade(g)?, this_year))
        }
        (_, current) => current,
    };
    let me = sqlx::query_as(concat!(
        "UPDATE members SET display_name = $2, bio = $3, github = $4, website = $5, graduation_year = $6
         WHERE id = $1 RETURNING ",
        me_columns!()
    ))
    .bind(user.id)
    .bind(display_name)
    .bind(bio)
    .bind(github)
    .bind(website)
    .bind(graduation_year)
    .fetch_one(&s.db)
    .await?;
    Ok(Json(me))
}

#[derive(Deserialize)]
struct PasswordIn {
    current: String,
    new: String,
}

async fn change_password(
    State(s): State<AppState>,
    Auth(user): Auth,
    headers: HeaderMap,
    Json(input): Json<PasswordIn>,
) -> ApiResult<serde_json::Value> {
    let new = password(&input.new)?;
    if input.current.len() > 72 || input.current.contains('\0') {
        return Err(bad("지금 비밀번호가 맞지 않습니다."));
    }
    let token = auth::session_token(&headers).ok_or(AppError::Unauthorized)?;
    let mut tx = s.db.begin().await?;
    let updated = sqlx::query(
        "UPDATE members SET password_hash = crypt($3, gen_salt('bf', 10))
         WHERE id = $1 AND password_hash = crypt($2, password_hash)",
    )
    .bind(user.id)
    .bind(&input.current)
    .bind(new)
    .execute(&mut *tx)
    .await?;
    if updated.rows_affected() == 0 {
        return Err(bad("지금 비밀번호가 맞지 않습니다."));
    }
    sqlx::query(
        "DELETE FROM sessions WHERE member_id = $1 AND token_hash <> digest($2::text, 'sha256')",
    )
    .bind(user.id)
    .bind(token)
    .execute(&mut *tx)
    .await?;
    sqlx::query(
        "UPDATE password_resets SET status = 'canceled'
         WHERE member_id = $1 AND status IN ('pending', 'approved')",
    )
    .bind(user.id)
    .execute(&mut *tx)
    .await?;
    tx.commit().await?;
    Ok(Json(serde_json::json!({ "ok": true })))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[tokio::test]
    #[ignore = "requires PostgreSQL with pgcrypto; uses only temporary tables"]
    async fn password_change_preserves_only_current_session() {
        let db = sqlx::postgres::PgPoolOptions::new()
            .max_connections(1)
            .connect(
                &std::env::var("DATABASE_URL")
                    .unwrap_or_else(|_| "postgres:///log_study?host=/tmp".into()),
            )
            .await
            .unwrap();
        sqlx::raw_sql(
            "CREATE TEMP TABLE members (id bigint PRIMARY KEY, password_hash text);
            CREATE TEMP TABLE sessions (member_id bigint, token_hash bytea);
            INSERT INTO members VALUES (1, crypt('old-password', gen_salt('bf', 4)));",
        )
        .execute(&db)
        .await
        .unwrap();
        let current = "a".repeat(64);
        let other = "b".repeat(64);
        let unrelated = "c".repeat(64);
        for (member, token) in [(1, &current), (1, &other), (2, &unrelated)] {
            sqlx::query("INSERT INTO sessions VALUES ($1, digest($2::text, 'sha256'))")
                .bind(member)
                .bind(token)
                .execute(&db)
                .await
                .unwrap();
        }
        let state = AppState {
            db: db.clone(),
            secure_cookies: false,
            unfurl_rates: Default::default(),
            reset_rates: Default::default(),
            login_failures: Default::default(),
            discord: None,
        };
        let user = User {
            id: 1,
            login_id: "tester".into(),
            display_name: "Tester".into(),
            role: "member".into(),
            graduation_year: Some(2028),
        };
        let mut headers = HeaderMap::new();
        headers.insert(
            axum::http::header::COOKIE,
            format!("sid={current}").parse().unwrap(),
        );
        assert!(
            change_password(
                State(state.clone()),
                Auth(user.clone()),
                headers.clone(),
                Json(PasswordIn {
                    current: "wrong-password".into(),
                    new: "new-password".into()
                })
            )
            .await
            .is_err()
        );
        let count: i64 = sqlx::query_scalar("SELECT count(*) FROM sessions")
            .fetch_one(&db)
            .await
            .unwrap();
        assert_eq!(count, 3);
        let result = change_password(
            State(state),
            Auth(user),
            headers,
            Json(PasswordIn {
                current: "old-password".into(),
                new: "new-password".into(),
            }),
        )
        .await;
        assert!(result.is_ok());
        let remaining: Vec<i64> =
            sqlx::query_scalar("SELECT member_id FROM sessions ORDER BY member_id")
                .fetch_all(&db)
                .await
                .unwrap();
        assert_eq!(remaining, vec![1, 2]);
        let kept: bool = sqlx::query_scalar("SELECT EXISTS (SELECT 1 FROM sessions WHERE member_id = 1 AND token_hash = digest($1::text, 'sha256'))").bind(current).fetch_one(&db).await.unwrap();
        assert!(kept);
        let changed: bool = sqlx::query_scalar(
            "SELECT password_hash = crypt('new-password', password_hash) FROM members WHERE id = 1",
        )
        .fetch_one(&db)
        .await
        .unwrap();
        assert!(changed);
        db.close().await;
    }

    #[test]
    fn passwords_respect_character_and_bcrypt_byte_limits() {
        assert!(password("가".repeat(7).as_str()).is_err());
        assert!(password("가".repeat(24).as_str()).is_ok());
        assert!(password("가".repeat(25).as_str()).is_err());
        assert!(password("abcdefgh\0suffix").is_err());
        assert!(password(&"a".repeat(72)).is_ok());
        assert!(password(&"a".repeat(73)).is_err());
    }
}
