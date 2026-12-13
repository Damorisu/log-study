<div align="center">

<img src="docs/icon.svg" width="128" height="128" alt=".log 아이콘">

# .log

**회원 누구나 챌린지를 내고 도전해 풀이 로그를 쌓아 가는 동아리 웹 포털**

*Field notes from the engineers of tomorrow.*

![Rust 2024](https://img.shields.io/badge/Rust-2024-000000?logo=rust&logoColor=white)
![axum 0.8](https://img.shields.io/badge/axum-0.8-000000)
![PostgreSQL 15+](https://img.shields.io/badge/PostgreSQL-15%2B-4169E1?logo=postgresql&logoColor=white)
![JavaScript ES modules](https://img.shields.io/badge/JavaScript-ES%20modules-F7DF1E?logo=javascript&logoColor=black)
![No build step](https://img.shields.io/badge/build-none-555555)
![UI Korean](https://img.shields.io/badge/UI-Korean-2433FF)

[스크린샷](#스크린샷) · [기술 스택](#기술-스택) · [시작하기](#시작하기)

</div>

챌린지를 내고, 도전하고, 시도한 것과 막힌 곳을 로그로 남기는 스터디 기록장이다.

- **챌린지**: 회원 누구나 문제를 내고 도전한다.
- **풀이 로그**: 진행 중·해결·막힘 상태로 풀이 과정을 남긴다.
- **난이도 티어**: Bit부터 Tera까지, 해결한 회원의 평가로 정해진다.
- **기수 연대기 · 수상**: 기수별 활동과 수상 기록을 한눈에 본다.

## 스크린샷

![홈](docs/screenshots/home.png)

| 기수 연대기 · 수상 | 챌린지 목록 |
|---|---|
| ![기수 연대기 · 수상](docs/screenshots/chronicle.png) | ![챌린지 목록](docs/screenshots/challenges.png) |

| 챌린지 상세 | 풀이 로그 |
|---|---|
| ![챌린지 상세](docs/screenshots/challenge.png) | ![풀이 로그](docs/screenshots/log.png) |

| 편집기 | 댓글 |
|---|---|
| ![편집기](docs/screenshots/editor.png) | ![댓글](docs/screenshots/comments.png) |

![모바일](docs/screenshots/mobile.png)

## 기술 스택

| 영역 | 사용 기술 |
|---|---|
| 서버 | ![Rust](https://img.shields.io/badge/Rust-000000?logo=rust&logoColor=white) ![axum](https://img.shields.io/badge/axum-0.8-000000) ![Tokio](https://img.shields.io/badge/Tokio-1-000000?logo=tokio&logoColor=white) ![tower-http](https://img.shields.io/badge/tower--http-0.7-555555) ![reqwest](https://img.shields.io/badge/reqwest-0.13-555555) |
| 데이터베이스 | ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white) ![sqlx](https://img.shields.io/badge/sqlx-0.9-555555) |
| 웹 | ![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black) ![HTML](https://img.shields.io/badge/HTML-E34F26?logo=html5&logoColor=white) ![CSS](https://img.shields.io/badge/CSS-663399?logo=css&logoColor=white) ![WebGL2](https://img.shields.io/badge/WebGL2-990000?logo=webgl&logoColor=white) |
| 운영 | ![Caddy](https://img.shields.io/badge/Caddy-1F88C0?logo=caddy&logoColor=white) ![Discord](https://img.shields.io/badge/Discord-webhook-5865F2?logo=discord&logoColor=white) |

## 시작하기

준비물: Rust stable, PostgreSQL 15+

```sh
createdb log_study
LOG_STUDY_SEED=1 cargo run
```

`http://127.0.0.1:8080`에서 열린다. 테스트는 `cargo test`로 돌린다.
