mod api;
mod error;

use std::{env, net::SocketAddr, path::PathBuf};

use axum::Router;
use sqlx::{PgPool, postgres::PgPoolOptions};
use tower_http::{
    compression::CompressionLayer,
    services::{ServeDir, ServeFile},
};

#[derive(Clone)]
pub struct AppState {
    pub db: PgPool,
}

#[tokio::main]
async fn main() {
    let database_url =
        env::var("DATABASE_URL").unwrap_or_else(|_| "postgres:///log_study?host=/tmp".into());
    let port: u16 = env::var("PORT").ok().and_then(|p| p.parse().ok()).unwrap_or(8080);
    let web_dir = PathBuf::from(env::var("WEB_DIR").unwrap_or_else(|_| "web".into()));

    let db = PgPoolOptions::new()
        .max_connections(10)
        .connect(&database_url)
        .await
        .unwrap_or_else(|e| panic!("DB 연결 실패 ({database_url}): {e}"));

    sqlx::migrate!("./migrations")
        .run(&db)
        .await
        .expect("마이그레이션 실패");
    seed_if_empty(&db).await;

    // /api 밖의 경로는 정적 파일, 없으면 index.html(SPA 라우팅)로 보낸다.
    let spa = ServeDir::new(&web_dir).fallback(ServeFile::new(web_dir.join("index.html")));
    let app = Router::new()
        .nest("/api", api::router())
        .fallback_service(spa)
        .layer(CompressionLayer::new())
        .with_state(AppState { db });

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

/// 회원이 한 명도 없으면 seeds/seed.sql을 한 번 넣는다. 파일이 없으면 건너뛴다.
async fn seed_if_empty(db: &PgPool) {
    let members: i64 = sqlx::query_scalar("SELECT count(*) FROM members")
        .fetch_one(db)
        .await
        .expect("members 조회 실패");
    if members > 0 {
        return;
    }
    let Ok(sql) = std::fs::read_to_string("seeds/seed.sql") else {
        return;
    };
    // seed.sql이 BEGIN/COMMIT으로 스스로 트랜잭션을 연다.
    sqlx::raw_sql(sqlx::AssertSqlSafe(sql))
        .execute(db)
        .await
        .expect("시드 실행 실패");
    println!("log-study: 예시 데이터를 넣었습니다");
}
