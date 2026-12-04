# .log

회원 누구나 챌린지를 내고 도전을 신청해 풀이 로그를 쌓아 가는 동아리 웹 포털.

> Field notes from the engineers of tomorrow.

## 스크린샷

그림 속 챌린지·로그는 "Challenge 1" 같은 자리표시 데이터다.

![홈 히어로](docs/screenshots/home.png)

*홈 히어로 — 로고 애니메이션과 WebGL2 사선 배경*

| 기수 연대기 | 챌린지 목록 |
|---|---|
| ![기수 연대기](docs/screenshots/chronicle.png) | ![챌린지 목록](docs/screenshots/challenges.png) |
| 받은 기수와 다음 기수의 회원·로그·해결 수 그래프 | 분야·난이도·검색어 필터와 도전·상태 집계 |

| 챌린지 상세 | 풀이 로그 |
|---|---|
| ![챌린지 상세](docs/screenshots/challenge.png) | ![풀이 로그](docs/screenshots/log.png) |
| 문제 본문, 도전하는 사람 목록, 시간순 로그 계보 | 진행 중·해결·막힘 상태와 Markdown 풀이 기록 |

| 가입 | 모바일 |
|---|---|
| ![가입](docs/screenshots/signup.png) | ![모바일](docs/screenshots/mobile.png) |
| ID·비밀번호·현재 학년 입력 | 모바일 화면 배치 |

## 기능

- **공지 (`admin`)**: 읽기는 누구나 할 수 있다. 작성·수정·삭제와 상단 고정(`pinned`)은 운영진(`admin`) 계정만 가능하다.
- **챌린지 내기 · 도전 신청**: 로그인한 회원 누구나 분야(`algorithm`, `web`, `systems`, `security`, `data`, `etc`), 난이도(1~5), 태그(최대 6개), 한 줄 요약, Markdown 본문(미리보기 포함)으로 챌린지를 낼 수 있다. 낸 사람은 처음부터 도전자로 등록된다. 수정은 작성자와 `admin`이 하며, 삭제는 다른 회원의 풀이 로그가 없을 때만 가능하다. 누구나 자유롭게 도전 신청·취소를 할 수 있고, 상세 화면에 도전하는 사람 목록과 오래된 순 로그 계보가 표시된다.
- **풀이 로그**: 챌린지 하나에 속하며 상태를 `진행 중(doing)`, `해결(solved)`, `막힘(stuck)` 중 하나로 남긴다. 로그를 쓰면 해당 챌린지에 자동으로 도전 신청된다. 본문은 Markdown(시도한 것 / 막힌 곳 / 다음에 할 것 틀)으로 작성한다. 수정은 쓴 사람 본인만 가능하고, 삭제는 본인과 `admin`이 할 수 있다. 상세 화면에서 같은 챌린지에 남은 다른 로그도 함께 본다.
- **프로필**: 회원별 페이지에서 소개, GitHub, 웹사이트, 도전 중인 챌린지(내 로그 수·해결 여부 포함), 남긴 로그를 본다. 본인은 이름·소개·링크·비밀번호를 바꿀 수 있고, 기수를 받기 전이라면 학년도 수정할 수 있다.
- **기수 연대기**: 이미 기수를 받은 기수와 다음에 받을 기수 하나까지의 회원 수·로그 수·해결 수를 홈 화면 그래프로 보여 준다. 첫 기수가 붙기 전에는 1기(현재 3학년)만 표시한다.

## 학년과 기수 규칙

- 가입할 때 ID(영문 소문자·숫자·`_`, 3~20자), 비밀번호(8자 이상, 72바이트 이하), 현재 학년(1~3)만 받는다.
- 학년 `g`로 `Y`년에 가입하면 기수를 받는 해(`graduation_year`)는 `Y + 4 − g`다.
- 기수는 `graduation_year`년 1월 1일(서울 시각, UTC+9)에 붙는다.
- 첫 기수(1기)는 기본 `2027`년이며 `FIRST_COHORT_YEAR`로 바꿀 수 있다. 예를 들어 2026년에 가입한 3학년은 2027년 1월에 1기가 되고, 1학년은 매년 1월마다 학년이 올라 2029년 1월에 3기가 된다.
- 학년은 DB에 따로 갱신하지 않고 `graduation_year`와 현재 서울 연도로 계산한다. 기수를 받은 뒤에는 학년을 바꿀 수 없다.
- 운영진(`admin`) 계정은 `graduation_year`가 비어 있으며 `운영진`으로 표시된다.

## 아키텍처

```mermaid
flowchart LR
  subgraph client["Browser"]
    spa["바닐라 ES 모듈 SPA"]
    fx["WebGL2 · View Transitions"]
  end

  subgraph server["axum"]
    comp["gzip / br 압축"]
    api["/api 라우터"]
    csrf["CSRF 헤더 검사 (x-log-study)"]
    sess["세션 쿠키 (sid)"]
    static["정적 파일 · SPA 폴백"]
  end

  subgraph db["PostgreSQL"]
    tables["테이블 (sqlx)"]
    crypto["pgcrypto (bcrypt · 세션 토큰 sha256)"]
  end

  client --> comp
  comp --> api
  comp --> static
  api --> csrf
  csrf --> sess
  sess --> tables
  sess --> crypto
```

세션 토큰은 `pgcrypto`로 만든 32바이트 난수(64자리 16진수)이며, 원문은 `sid` 쿠키(`HttpOnly`, `SameSite=Lax`, 30일)에만 두고 DB에는 sha256 해시만 저장한다. `GET`·`HEAD`·`OPTIONS` 외의 `/api` 요청은 `x-log-study` 헤더가 없으면 차단한다. 로그인 실패는 ID별로 10분에 8회까지 제한하며, 없는 ID에도 동일한 bcrypt 연산을 수행해 ID 존재 여부를 숨긴다.

### 요청 흐름: 풀이 로그 쓰기

```mermaid
sequenceDiagram
  participant B as Browser
  participant A as axum
  participant P as PostgreSQL

  B->>A: POST /api/logs (Cookie: sid, x-log-study, JSON)
  A->>A: CSRF 헤더(x-log-study) 검사
  A->>P: sessions 조회 (토큰 sha256 · 만료 시각 확인)
  P-->>A: 회원 정보
  A->>A: 제목 · 본문 · 상태 검증
  A->>P: 트랜잭션 시작
  A->>P: challenges 존재 확인
  A->>P: participations 자동 등록 (중복 무시)
  A->>P: logs 저장 (RETURNING id)
  A->>P: 트랜잭션 커밋
  P-->>A: 새 로그 id
  A-->>B: 200 OK (생성된 id JSON)
```

## ER 다이어그램

`migrations/0001_init.sql` 기준 핵심 컬럼과 관계다.

```mermaid
erDiagram
  members {
    bigserial id PK
    text login_id UK
    text password_hash
    text display_name
    integer graduation_year "admin은 NULL"
    text role "admin / member"
  }

  sessions {
    bytea token_hash PK "sha256"
    bigint member_id FK
    timestamptz expires_at
  }

  notices {
    bigserial id PK
    bigint author_id FK
    text title
    boolean pinned
    timestamptz created_at
  }

  challenges {
    bigserial id PK
    bigint author_id FK
    text title
    text category
    smallint difficulty "1~5"
    text tags "TEXT[]"
  }

  participations {
    bigint challenge_id PK,FK
    bigint member_id PK,FK
    timestamptz joined_at
  }

  logs {
    bigserial id PK
    bigint challenge_id FK
    bigint author_id FK
    text title
    text status "doing / solved / stuck"
    timestamptz created_at
  }

  members ||--o{ sessions : "세션"
  members ||--o{ notices : "작성"
  members ||--o{ challenges : "출제"
  members ||--o{ participations : "도전"
  challenges ||--o{ participations : "참여"
  members ||--o{ logs : "기록"
  challenges ||--o{ logs : "소속"
```

## 실행

준비물: Rust stable, PostgreSQL 15+

```sh
createdb log_study
cargo run
```

서버는 `http://127.0.0.1:8080`에서 열린다. 시작할 때 `migrations/` 스키마를 자동 적용하고 `admin` 계정이 없으면 만든다. 예시 데이터가 필요하면 `LOG_STUDY_SEED=1`을 주고 실행한다.

| 환경 변수 | 기본값 | 설명 |
|---|---|---|
| `DATABASE_URL` | `postgres:///log_study?host=/tmp` | PostgreSQL 접속 주소 |
| `PORT` | `8080` | HTTP 서버 포트 (`127.0.0.1`에 바인드) |
| `WEB_DIR` | `web` | 정적 파일과 `index.html` 경로 |
| `LOG_STUDY_SEED` | 미설정 | `1`이면 `admin` 외 회원이 없을 때 `seeds/seed.sql` 실행 |
| `ADMIN_PASSWORD` | `admin` | 최초 생성되는 `admin` 계정 비밀번호 (72바이트 이하, NUL 불가) |
| `FIRST_COHORT_YEAR` | `2027` | 1기 기수를 받는 기준 연도 |
| `COOKIE_SECURE` | 미설정 | `1`이면 세션 쿠키에 `Secure` 속성 추가 (HTTPS 환경) |

## 운영진 계정

운영진 계정이 없는 DB로 처음 실행하면 `admin` / `admin` 계정이 자동으로 만들어진다. 비밀번호가 기본값(`admin`)인 상태면 서버를 시작할 때마다 경고를 출력한다.

> [!WARNING]
> 배포 전에 반드시 `ADMIN_PASSWORD`로 기본 비밀번호(`admin`)를 바꿔야 한다.
> 이미 존재하는 `admin` 계정의 비밀번호는 `ADMIN_PASSWORD`로 덮어쓰지 않는다. 계정이 먼저 만들어졌다면 `admin`으로 로그인해 비밀번호를 직접 바꾼다.

## 폴더 구조와 기능 추가

```text
src/
  main.rs          서버 시작, 환경 변수, 마이그레이션·시드, 정적 파일/SPA 폴백
  auth.rs          세션 쿠키, CSRF 미들웨어, 로그인 실패 제한
  standing.rs      학년·기수 계산 (서울 시각 기준)
  api/             JSON API (account, members, notices, challenges, logs, chronicle)
migrations/        PostgreSQL 스키마 (0001_init.sql)
seeds/             개발용 예시 데이터 (seed.sql)
web/               빌드 없는 바닐라 ES 모듈 SPA (index.html, js/app.js, js/views/)
docs/screenshots/  화면 스크린샷
PLAN.md            개발 계획과 디자인 원칙
```

새 기능 추가 방법(`PLAN.md` 4장):

- **백엔드**: `src/api/<기능>.rs`를 만들고 `src/api/mod.rs`의 `router()`에 `.merge(...)` 한 줄을 더한다.
- **프론트엔드**: `web/js/views/<기능>.js`에서 `routes`를 내보내고 `web/js/app.js`에 `import` 한 줄과 `ROUTES` 등록을 더한다.

## 언어 통계

`seeds/` 아래 파일은 예시 데이터이므로 `.gitattributes`에 `seeds/** linguist-vendored`를 두어 GitHub 언어 통계에서 제외했다.
