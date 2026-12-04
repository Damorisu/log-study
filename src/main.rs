mod api;
mod auth;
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
    http::{HeaderValue, header},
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
    };

    // /api 밖의 경로는 정적 파일, 없으면 index.html(SPA 라우팅)로 보낸다.
    let spa = ServeDir::new(&web_dir).fallback(ServeFile::new(web_dir.join("index.html")));
    let uploads = ServeDir::new(env::var("UPLOAD_DIR").unwrap_or_else(|_| "data/uploads".into()));
    let uploads = axum::routing::get_service(uploads)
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
        ));
    let app = Router::new()
        .nest_service("/uploads", uploads)
        .nest("/api", api::router())
        .fallback_service(spa)
        .layer(CompressionLayer::new())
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

/// 운영진 계정이 없으면 ADMIN_PASSWORD로 만들고, 미설정 시 기본값 admin을 쓴다.
async fn ensure_admin(db: &PgPool) {
    let exists: bool = sqlx::query_scalar(
        "SELECT EXISTS (SELECT 1 FROM members WHERE login_id = 'admin' AND role = 'admin')",
    )
    .fetch_one(db)
    .await
    .expect("운영진 조회 실패");
    if !exists {
        let password = env::var("ADMIN_PASSWORD").unwrap_or_else(|_| "admin".into());
        assert!(
            !password.is_empty() && password.len() <= 72 && !password.contains('\0'),
            "ADMIN_PASSWORD는 72바이트 이하이며 NUL을 포함할 수 없습니다"
        );
        sqlx::query(
            "INSERT INTO members (login_id, password_hash, display_name, graduation_year, role)
         VALUES ('admin', crypt($1, gen_salt('bf', 10)), '운영진', NULL, 'admin')
         ON CONFLICT (login_id) DO NOTHING",
        )
        .bind(&password)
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
