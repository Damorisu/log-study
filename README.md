# .log 스터디 포털

선배가 남긴 풀이 로그에서 시작해 다음 기수에게 기록을 남기는 동아리 포털.

## 실행

필요한 것: Rust 1.94 이상, PostgreSQL 15 이상

```sh
createdb log_study
cargo run
```

브라우저에서 http://127.0.0.1:8080 을 연다. 처음 실행할 때 마이그레이션을 적용하고, 회원이 없으면 `seeds/seed.sql`의 예시 데이터를 넣는다.

| 환경 변수 | 기본값 |
|---|---|
| `DATABASE_URL` | `postgres:///log_study?host=/tmp` |
| `PORT` | `8080` |
| `WEB_DIR` | `web` |

## 구조

- `src/` Rust 백엔드 (axum + sqlx). `/api/*`는 JSON, 나머지 경로는 `web/`의 정적 파일과 SPA 폴백.
- `migrations/` PostgreSQL 스키마
- `seeds/` 예시 데이터
- `web/` 빌드 단계 없는 프론트엔드 (ES 모듈, WebGL2, SVG)
- `PLAN.md` 개발 계획과 디자인 원칙
