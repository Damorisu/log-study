mod api;
mod auth;
mod discord;
mod error;
mod rate_limit;
mod standing;

use std::{
    collections::HashMap,
    env,
    net::SocketAddr,
    path::PathBuf,
    sync::{Arc, Mutex},
    time::Instant,
};

use axum::{
    Router,
    extract::{Request, State},
    http::{HeaderValue, header},
    middleware::{self, Next},
    response::Response,
};
use sqlx::{PgPool, postgres::PgPoolOptions};
use tower_http::{
    compression::CompressionLayer,
    services::{ServeDir, ServeFile},
    set_header::SetResponseHeaderLayer,
};

#[derive(Clone)]
pub struct AppState {
    pub db: PgPool,
    /// HTTPS 뒤에서 돌 때 쿠키에 Secure를 붙인다 (COOKIE_SECURE=1).
    pub secure_cookies: bool,
    /// 회원별 링크 미리보기 요청 횟수.
    pub unfurl_rates: Arc<Mutex<HashMap<i64, (u32, Instant)>>>,
    /// 로그인 실패 횟수: ID별 (횟수, 첫 실패 시각)
    pub login_failures: Arc<Mutex<HashMap<String, (u32, Instant)>>>,
    pub discord: Option<Arc<discord::Webhook>>,
}

#[tokio::main]
async fn main() {
    let database_url =
        env::var("DATABASE_URL").unwrap_or_else(|_| "postgres:///log_study?host=/tmp".into());
    let port: u16 = env::var("PORT")
        .ok()
        .and_then(|p| p.parse().ok())
        .unwrap_or(8080);
    let web_dir = PathBuf::from(env::var("WEB_DIR").unwrap_or_else(|_| "web".into()));
    let first_cohort_year = env::var("FIRST_COHORT_YEAR")
        .ok()
        .and_then(|y| y.parse().ok())
        .unwrap_or(2027);
    standing::init(first_cohort_year);

    let db = PgPoolOptions::new()
        .max_connections(10)
        .connect(&database_url)
        .await
        .unwrap_or_else(|e| panic!("DB 연결 실패 ({database_url}): {e}"));

    sqlx::migrate!("./migrations")
        .run(&db)
        .await
        .expect("마이그레이션 실패");
    ensure_admin(&db).await;
    if env::var("LOG_STUDY_SEED").as_deref() == Ok("1") {
        seed_if_empty(&db).await;
    }

    let state = AppState {
        db,
        secure_cookies: env::var("COOKIE_SECURE").as_deref() == Ok("1"),
        login_failures: Arc::default(),
        unfurl_rates: Arc::default(),
        discord: discord::Webhook::from_env(),
    };

    // /api 밖의 경로는 정적 파일, 없으면 index.html(SPA 라우팅)로 보낸다.
    let spa: axum::routing::MethodRouter = axum::routing::get_service(
        ServeDir::new(&web_dir).fallback(ServeFile::new(web_dir.join("index.html"))),
    )
    .layer::<_, std::convert::Infallible>(SetResponseHeaderLayer::if_not_present(
        header::CACHE_CONTROL,
        HeaderValue::from_static("no-cache"),
    ));
    let uploads = uploads_service(env::var("UPLOAD_DIR").unwrap_or_else(|_| "data/uploads".into()));
    let app = Router::new()
        .nest_service("/uploads", uploads)
        .nest("/api", api::router())
        .fallback_service(spa)
        .layer(CompressionLayer::new())
        .layer(middleware::from_fn_with_state(
            state.secure_cookies,
            security_headers,
        ))
        .with_state(state);

    let addr = SocketAddr::from(([127, 0, 0, 1], port));
    let listener = tokio::net::TcpListener::bind(addr)
        .await
        .unwrap_or_else(|e| panic!("{addr}에 바인드 실패: {e}"));
    println!("log-study: http://{addr}");
    axum::serve(listener, app)
        .with_graceful_shutdown(async {
            let _ = tokio::signal::ctrl_c().await;
        })
        .await
        .expect("서버 오류");
}

fn uploads_service(dir: impl AsRef<std::path::Path>) -> axum::routing::MethodRouter {
    axum::routing::get_service(ServeDir::new(dir))
        .layer::<_, std::convert::Infallible>(SetResponseHeaderLayer::overriding(
            header::X_CONTENT_TYPE_OPTIONS,
            HeaderValue::from_static("nosniff"),
        ))
        .layer::<_, std::convert::Infallible>(SetResponseHeaderLayer::overriding(
            header::CONTENT_SECURITY_POLICY,
            HeaderValue::from_static("default-src 'none'; img-src 'self'; sandbox"),
        ))
        .layer::<_, std::convert::Infallible>(SetResponseHeaderLayer::overriding(
            header::CACHE_CONTROL,
            HeaderValue::from_static("public, max-age=31536000, immutable"),
        ))
}

const CSP: &str = "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; font-src 'self' https://fonts.gstatic.com; img-src 'self' https:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'none'";

async fn security_headers(State(secure): State<bool>, req: Request, next: Next) -> Response {
    let mut response = next.run(req).await;
    let headers = response.headers_mut();
    headers
        .entry(header::CONTENT_SECURITY_POLICY)
        .or_insert(HeaderValue::from_static(CSP));
    headers.insert(
        header::X_CONTENT_TYPE_OPTIONS,
        HeaderValue::from_static("nosniff"),
    );
    headers.insert(
        header::REFERRER_POLICY,
        HeaderValue::from_static("strict-origin-when-cross-origin"),
    );
    headers.insert(header::X_FRAME_OPTIONS, HeaderValue::from_static("DENY"));
    if secure {
        headers.insert(
            header::STRICT_TRANSPORT_SECURITY,
            HeaderValue::from_static("max-age=31536000"),
        );
    }
    response
}

fn admin_creation_password(
    exists: bool,
    secure: bool,
    configured: Option<&str>,
) -> Result<Option<&str>, &'static str> {
    if exists {
        return Ok(None);
    }
    let password = configured.unwrap_or("admin");
    if secure && password == "admin" {
        return Err(
            "COOKIE_SECURE=1에서 admin 계정을 생성하려면 기본값(admin)이 아닌 ADMIN_PASSWORD를 설정해야 합니다",
        );
    }
    Ok(Some(password))
}

async fn ensure_admin(db: &PgPool) {
    let exists: bool = sqlx::query_scalar(
        "SELECT EXISTS (SELECT 1 FROM members WHERE login_id = 'admin' AND role = 'admin')",
    )
    .fetch_one(db)
    .await
    .expect("운영진 조회 실패");
    let configured = env::var("ADMIN_PASSWORD").ok();
    let password = admin_creation_password(
        exists,
        env::var("COOKIE_SECURE").as_deref() == Ok("1"),
        configured.as_deref(),
    )
    .unwrap_or_else(|reason| panic!("log-study: {reason}"));
    if let Some(password) = password {
        assert!(
            !password.is_empty() && password.len() <= 72 && !password.contains('\0'),
            "ADMIN_PASSWORD는 72바이트 이하이며 NUL을 포함할 수 없습니다"
        );
        sqlx::query(
            "INSERT INTO members (login_id, password_hash, display_name, graduation_year, role)
         VALUES ('admin', crypt($1, gen_salt('bf', 10)), '운영진', NULL, 'admin')
         ON CONFLICT (login_id) DO NOTHING",
        )
        .bind(password)
        .execute(db)
        .await
        .expect("운영진 계정 만들기 실패");
        let admin: bool =
            sqlx::query_scalar("SELECT role = 'admin' FROM members WHERE login_id = 'admin'")
                .fetch_one(db)
                .await
                .expect("운영진 확인 실패");
        assert!(admin, "admin ID가 일반 회원에게 사용되고 있습니다");
    }
    let weak: bool = sqlx::query_scalar(
        "SELECT coalesce(bool_or(password_hash = crypt('admin', password_hash)), false)
         FROM members WHERE login_id = 'admin' AND password_hash LIKE '$2%'",
    )
    .fetch_one(db)
    .await
    .expect("운영진 비밀번호 확인 실패");
    if weak {
        eprintln!(
            "log-study: 경고: admin 계정 비밀번호가 기본값(admin)입니다. 배포 전에 바꾸세요."
        );
    }
}

/// 개발용: admin 말고 회원이 없으면 seeds/seed.sql을 한 번 넣는다. seed.sql이 스스로 트랜잭션을 연다.
async fn seed_if_empty(db: &PgPool) {
    let members: i64 = sqlx::query_scalar("SELECT count(*) FROM members WHERE login_id <> 'admin'")
        .fetch_one(db)
        .await
        .expect("members 조회 실패");
    if members > 0 {
        return;
    }
    let Ok(sql) = std::fs::read_to_string("seeds/seed.sql") else {
        return;
    };
    sqlx::raw_sql(sqlx::AssertSqlSafe(sql))
        .execute(db)
        .await
        .expect("시드 실행 실패");
    println!("log-study: 예시 데이터를 넣었습니다");
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn admin_creation_requires_nondefault_password_only_in_production() {
        for password in [None, Some("admin")] {
            assert_eq!(
                admin_creation_password(false, false, password),
                Ok(Some("admin"))
            );
            assert!(admin_creation_password(false, true, password).is_err());
        }
        for secure in [false, true] {
            assert_eq!(
                admin_creation_password(false, secure, Some("strong-password")),
                Ok(Some("strong-password"))
            );
            for password in [None, Some("admin"), Some("strong-password")] {
                assert_eq!(admin_creation_password(true, secure, password), Ok(None));
            }
        }
    }

    async fn request(
        mut app: impl axum::ServiceExt<Request, Response = Response, Error = std::convert::Infallible>,
        path: &str,
    ) -> Response {
        app.call(
            Request::builder()
                .uri(path)
                .body(axum::body::Body::empty())
                .unwrap(),
        )
        .await
        .unwrap()
    }

    #[tokio::test]
    async fn headers_cover_success_errors_and_preserve_upload_sandbox() {
        let dir = env::temp_dir().join(format!(
            "log-study-headers-{}-{}",
            std::process::id(),
            std::time::SystemTime::now()
                .duration_since(std::time::UNIX_EPOCH)
                .unwrap()
                .as_nanos()
        ));
        std::fs::create_dir(&dir).unwrap();
        std::fs::write(dir.join("image.png"), b"image").unwrap();
        for secure in [false, true] {
            let app = Router::new()
                .route(
                    "/status/{status}",
                    axum::routing::get(
                        |axum::extract::Path(status): axum::extract::Path<u16>| async move {
                            axum::http::StatusCode::from_u16(status).unwrap()
                        },
                    ),
                )
                .nest_service("/uploads", uploads_service(&dir))
                .layer(middleware::from_fn_with_state(secure, security_headers));
            let mut cases: Vec<_> = [200, 400, 403, 404, 413, 500]
                .into_iter()
                .map(|status| (format!("/status/{status}"), status, false))
                .collect();
            cases.extend([
                ("/missing".into(), 404, false),
                ("/uploads/image.png".into(), 200, true),
                ("/uploads/missing.png".into(), 404, true),
            ]);
            for (path, status, upload) in cases {
                let response = request(app.clone(), &path).await;
                assert_eq!(response.status().as_u16(), status);
                let headers = response.headers();
                assert_eq!(headers[header::X_CONTENT_TYPE_OPTIONS], "nosniff");
                assert_eq!(headers[header::X_FRAME_OPTIONS], "DENY");
                assert_eq!(
                    headers[header::REFERRER_POLICY],
                    "strict-origin-when-cross-origin"
                );
                assert_eq!(
                    headers.contains_key(header::STRICT_TRANSPORT_SECURITY),
                    secure
                );
                if secure {
                    assert_eq!(
                        headers[header::STRICT_TRANSPORT_SECURITY],
                        "max-age=31536000"
                    );
                }
                assert_eq!(
                    headers[header::CONTENT_SECURITY_POLICY],
                    if upload {
                        "default-src 'none'; img-src 'self'; sandbox"
                    } else {
                        CSP
                    }
                );
                if upload {
                    assert_eq!(
                        headers[header::CACHE_CONTROL],
                        "public, max-age=31536000, immutable"
                    );
                }
            }
        }
        std::fs::remove_dir_all(dir).unwrap();
    }
}
