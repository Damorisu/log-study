<div align="center">

<img src="docs/icon.svg" width="128" height="128" alt=".log 아이콘">

# .log

**회원 누구나 챌린지를 내고 도전을 신청해 풀이 로그를 쌓아 가는 동아리 웹 포털**

*Field notes from the engineers of tomorrow.*

![Rust 2024](https://img.shields.io/badge/Rust-2024-000000?logo=rust&logoColor=white)
![axum 0.8](https://img.shields.io/badge/axum-0.8-000000)
![PostgreSQL 15+](https://img.shields.io/badge/PostgreSQL-15%2B-4169E1?logo=postgresql&logoColor=white)
![JavaScript ES modules](https://img.shields.io/badge/JavaScript-ES%20modules-F7DF1E?logo=javascript&logoColor=black)
![No build step](https://img.shields.io/badge/build-none-555555)
![UI Korean](https://img.shields.io/badge/UI-Korean-2433FF)

[스크린샷](#스크린샷) · [기능](#기능) · [기술 스택](#기술-스택) · [Markdown 문법](#markdown-문법) · [아키텍처](#아키텍처) · [개발 시작하기](#개발-시작하기)

</div>

챌린지를 내고, 도전하고, 시도한 것과 막힌 곳을 로그로 남기는 스터디 기록장이다. 서버는 Rust 하나, 화면은 빌드 없는 ES 모듈로 만들었다.

- **챌린지 · 풀이 로그**: 회원 누구나 챌린지를 내고 도전하며, 진행 중·해결·막힘 로그로 풀이 과정을 쌓는다.
- **30칸 난이도**: Bit부터 Tera까지 여섯 단계에 V~I을 두고, 해결한 회원의 체감 난이도로 다듬는다.
- **Markdown 편집기**: 코드 블록·터미널·콜아웃·링크 카드를 쓰고, 나란히 보기로 결과를 바로 확인한다.
- **기수 연대기 · 수상**: 기수별 로그·해결 수 그래프와 수상 기록을 홈 화면에 모은다.

## 기술 스택

| 영역 | 사용 기술 |
|---|---|
| 서버 | ![Rust](https://img.shields.io/badge/Rust-000000?logo=rust&logoColor=white) ![axum](https://img.shields.io/badge/axum-0.8-000000) ![Tokio](https://img.shields.io/badge/Tokio-1-000000?logo=tokio&logoColor=white) ![tower-http](https://img.shields.io/badge/tower--http-gzip%20%C2%B7%20br-555555) ![reqwest](https://img.shields.io/badge/reqwest-rustls-555555) |
| 데이터베이스 | ![PostgreSQL](https://img.shields.io/badge/PostgreSQL-4169E1?logo=postgresql&logoColor=white) ![sqlx](https://img.shields.io/badge/sqlx-0.9-555555) ![pgcrypto](https://img.shields.io/badge/pgcrypto-bcrypt%20%C2%B7%20sha256-555555) |
| 웹 | ![JavaScript](https://img.shields.io/badge/JavaScript-F7DF1E?logo=javascript&logoColor=black) ![HTML](https://img.shields.io/badge/HTML-E34F26?logo=html5&logoColor=white) ![CSS](https://img.shields.io/badge/CSS-663399?logo=css&logoColor=white) ![WebGL2](https://img.shields.io/badge/WebGL2-990000?logo=webgl&logoColor=white) ![Canvas 2D](https://img.shields.io/badge/Canvas-2D-555555) |
| 운영 | ![Caddy](https://img.shields.io/badge/Caddy-1F88C0?logo=caddy&logoColor=white) ![systemd](https://img.shields.io/badge/systemd-555555) ![Discord](https://img.shields.io/badge/Discord-webhook-5865F2?logo=discord&logoColor=white) |

외부 라이브러리 없이 만들 수 있는 것은 직접 만든다. Markdown 렌더러, 문법 강조, 편집기, 화면 전환, 히어로 배경과 점 배경 모두 직접 구현했다.

## 스크린샷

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

| 코드 블록 · 터미널 · 콜아웃 | 링크 카드 |
|---|---|
| ![코드 블록 · 터미널 · 콜아웃](docs/screenshots/content.png) | ![링크 카드](docs/screenshots/cards.png) |
| 파일 이름·문법 강조 코드 블록, 터미널, 콜아웃 | GitHub 카드와 외부 사이트 북마크 카드 |

| 편집기 | 댓글 · 답글 |
|---|---|
| ![편집기](docs/screenshots/editor.png) | ![댓글 · 답글](docs/screenshots/comments.png) |
| 도구 막대와 `/` 명령 메뉴 | 공지·챌린지·풀이 로그의 댓글과 답글 |

| 가입 | 모바일 |
|---|---|
| ![가입](docs/screenshots/signup.png) | ![모바일](docs/screenshots/mobile.png) |
| ID·비밀번호·현재 학년 입력 | 모바일 화면 배치 |

## 기능

- **공지**: 읽기는 누구나 할 수 있다. 작성·수정·삭제와 상단 고정(`pinned`)은 운영진만 할 수 있다.
- **챌린지 내기 · 도전 신청**: 로그인한 회원 누구나 분야(`algorithm`, `implementation`, `math`, `ai`, `web`, `systems`, `security`, `data`, `etc`), 난이도, 태그(최대 6개), 한 줄 요약, Markdown 본문(미리보기 포함)으로 챌린지를 낼 수 있다. 낸 사람은 처음부터 도전자로 등록된다. 수정은 작성자와 운영진이 하며, 삭제는 다른 회원의 풀이 로그가 없을 때만 가능하다. 누구나 자유롭게 도전 신청·취소를 할 수 있고, 상세 화면에 도전하는 사람 목록과 오래된 순 로그 계보가 표시된다.
- **난이도**: Bit·Byte·Kilo·Mega·Giga·Tera 여섯 단계(화면에는 고정폭 대문자)에 각각 V~I을 두어 30칸으로 나눈다. 단계마다 색과 단위(b·B·KB·MB·GB·TB)를 새긴 육각 엠블럼을 붙이고, 단계가 높을수록 안쪽 테·옆 장식·날개·왕관·후광을 더한다. 낸 사람이 처음 난이도를 정하고, 그 챌린지를 해결한 회원이 체감 난이도를 평가하면 평가 평균(반올림)을 난이도로 보여 준다. 낸 사람은 평가할 수 없고, 목록 필터는 여섯 단계로 고른다.
- **풀이 로그**: 챌린지 하나에 속하며 상태를 `진행 중(doing)`, `해결(solved)`, `막힘(stuck)` 중 하나로 남긴다. 로그를 쓰면 해당 챌린지에 자동으로 도전 신청된다. 본문은 Markdown(시도한 것 / 막힌 곳 / 다음에 할 것 틀)으로 작성한다. 수정은 쓴 사람 본인만 가능하고, 삭제는 본인과 운영진이 할 수 있다. 상세 화면에서 같은 챌린지에 남은 다른 로그도 함께 본다.
- **풀이 로그 공개 범위**: 남의 로그 본문과 댓글은 그 챌린지를 해결한 회원(해결 로그를 남겼거나 해결 로그에 함께 푼 사람으로 수락한 회원), 챌린지를 낸 사람, 운영진만 본다. 막힘 로그는 비회원을 포함해 누구나 본다. 목록에는 잠긴 로그도 제목과 잠금 표시로 나오고, 풀이 로그 메뉴의 전체 목록은 막힘 로그를 맨 위에 둔다.
- **함께 푼 사람**: 로그를 쓰거나 고칠 때 함께 푼 회원 ID를 10명까지 적는다. 받은 사람은 계정 메뉴의 함께 푼 기록 요청에서 수락하거나 거절하고, 수락한 사람만 로그에 표시된다. 수락한 뒤에도 스스로 빠질 수 있다.
- **프로필**: 회원별 페이지에서 소개, GitHub, 웹사이트, 낸 챌린지(도전한 사람·해결한 사람 수 포함), 도전 중인 챌린지(내 로그 수·해결 여부 포함, 자기가 낸 챌린지는 제외), 남긴 로그를 본다. 본인은 이름·소개·링크·비밀번호를 바꿀 수 있고, 기수를 받기 전이라면 학년도 수정할 수 있다.
- **홈 화면**: 로고 히어로 아래에 기수 연대기와 수상, 최신 챌린지와 공지를 보여 준다. 연대기·수상 영역은 회색 바탕으로 구분하고(아래 챌린지·공지의 흰 바탕과 만나는 곳은 그라데이션으로 이어진다), 그 위로 검은 히어로가 점점 작아지는 점으로 풀려 내려오고(히어로의 깎인 모서리 사선이 점 사이로 그대로 이어진다), 연대기 그래프 아래 빈자리를 점의 띠가 오른쪽 위로 흐르며 채운다. 마우스를 가까이 대면 점들이 포인터 쪽으로 끌려온다(동작 줄이기 설정이면 멈춘 그림 한 장, 좁은 화면에서는 띠 없이 점 전환만).
- **기수 연대기**: 이미 기수를 받은 기수와 다음에 받을 기수 하나까지의 로그 수·해결 수를 홈 화면 그래프로 보여 주고, 기수를 받은 뒤에는 회원 수도 함께 보여 준다. 첫 기수가 붙기 전에는 1기만 표시한다.
- **수상**: 조회는 누구나 할 수 있고, 추가·고치기·지우기는 운영진만 할 수 있다. 홈의 기수 연대기 옆 패널에 최근 수상과 전체 보기 링크를 보여 주고 운영진에게는 항목마다 고치기 링크를 붙이며, `/awards`에서 연도별 목록을, 회원 프로필에서 받은 상을 표시한다.
- **댓글 · 답글**: 공지·챌린지·풀이 로그 상세 화면 아래에 Markdown 댓글(최대 5,000자)과 답글을 남긴다. 수정은 작성자 본인만, 삭제는 본인과 운영진이 할 수 있다. 답글은 3단계까지 들여쓰고, 그보다 깊은 답글은 3단계에 평탄하게 배치하며 대상 댓글 링크를 붙인다. 답글이 없는 댓글은 바로 삭제하고 빈 삭제 부모도 함께 정리하며, 답글이 남은 댓글은 본문을 비우고 `삭제된 댓글입니다.`로 표시해 계층을 유지한다.
- **계정 메뉴**: 로그인하면 머리글의 이름을 눌러 내 프로필, 프로필 고치기, 로그아웃으로 간다. 받은 함께 푼 기록 요청이 있으면 그 메뉴와 건수가, 운영진에게는 비밀번호 찾기 요청과 대기 건수가 함께 보인다.
- **비밀번호 찾기**: 비밀번호는 bcrypt 해시로만 저장하므로 원래 비밀번호는 누구도 볼 수 없다. 로그인 화면의 `비밀번호를 잊었나요?`에서 ID와 메모를 보내면 6자리 확인 코드가 나오고, 운영진은 요청 목록의 코드와 본인이 알려 준 코드가 같을 때 승인한다. 승인되면 요청한 기기에서 24시간 안에 새 비밀번호를 정하고 바로 로그인하며, 다른 기기의 세션은 모두 끊긴다. 요청은 3일 뒤 만료되고, 같은 접속 주소에서 시간당 10번까지 보낼 수 있다. 새 요청이 들어와도 기존 요청은 그대로 남고, 비밀번호를 새로 정하면 그 회원의 나머지 요청은 취소된다. 운영진 계정은 대상이 아니다.
- **디스코드 알림**: `DISCORD_WEBHOOK_URL`이 설정되어 있으면 새 챌린지를 낼 때 디스코드 채널에 제목(사이트 링크), 요약, 분야, 난이도, 태그, 낸 사람을 카드로 보낸다. 전송은 저장 뒤 따로 하므로 실패해도 글쓰기에 영향이 없고, 멘션은 막으며, 서버 로그에 웹훅 주소를 남기지 않는다.
- **이미지 · GIF 업로드**: 편집기에서 클립보드 붙여넣기, 파일 끌어놓기, 파일 선택으로 이미지를 올린다. PNG·JPEG·GIF·WebP를 지원하며 파일당 최대 10 MiB, 회원당 시간당 60개까지 올릴 수 있다. 서버는 파일 헤더로 형식과 크기를 검사해 sha256 이름으로 저장하고, 본문 이미지는 클릭해 확대해 본다.
- **편집기**: 도구 막대, `/` 명령 메뉴, 단축키(`Cmd/Ctrl+B` 굵게, `I` 기울임, `Shift+X` 취소선, `E` 인라인 코드, `K` 링크), 작성·미리보기·나란히 보기 탭을 제공한다. 선택 영역에 URL을 붙여넣으면 링크로 감싸며, 코드 블록과 목록에서는 `Tab` 들여쓰기와 `Enter` 자동 이어쓰기를 지원한다.
- **링크 카드**: 단독 줄에 적힌 `http(s)` 주소는 미리보기 카드로, 문장 안의 자동 링크와 GitHub 링크는 줄 안 칩으로 표시한다. GitHub 주소(저장소·이슈·PR·커밋·파일·사용자)는 GitHub 카드로, 일반 웹 페이지는 Open Graph와 `<title>`·파비콘을 읽어 북마크 카드로 채운다.

## Markdown 문법

기본 Markdown(제목, 굵게·기울임·취소선, 인라인 코드, 목록, 인용, 구분선, 이미지)에 더해 아래 문법을 지원한다.

| 요소 | 문법 | 동작 |
|---|---|---|
| 코드 블록 파일 이름 | ```` ```rust src/main.rs ```` | 언어 뒤에 파일 이름 표시, 19개 언어 문법 강조와 복사 버튼 |
| 터미널 | ```` ```sh ```` / ```` ```console ```` | 명령 줄에 `$ ` 표시, 복사 시 명령만 복사(`console`은 `$ ` 줄만 명령) |
| 콜아웃 | `> [!NOTE] 제목` | `NOTE`, `TIP`, `IMPORTANT`, `WARNING`, `CAUTION` 5종(제목 생략 가능) |
| 토글 | `+++ 제목` ... `+++` | 접었다 펼치는 `<details>` 블록 |
| 표 | `\| 열 1 \| 열 2 \|` | `---`, `:---`, `:---:`, `---:` 정렬과 가로 스크롤 |
| 할 일 | `- [ ] 항목`, `- [x] 완료` | 체크박스 목록 |
| 키 입력 | `[[Cmd+K]]` | `<kbd>` 키캡으로 표시 |
| 링크 카드 · 칩 | 단독 줄 `https://...` / 문장 안 URL | 단독 줄은 GitHub·북마크 카드, 문장 안은 줄 안 칩 |

````markdown
```rust src/main.rs
fn main() {}
```

```console
$ cargo test
test result: ok.
```

> [!WARNING] 주의
> 본문에서 [[Ctrl+K]]로 링크를 넣는다.

+++ 펼쳐 보기
- [x] 완료
- [ ] 진행 예정
+++

| 항목 | 값 |
| :--- | ---: |
| 예시 | 1 |

https://github.com/owner/repo
````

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
    unfurl["/api/unfurl (SSRF 검사)"]
    upserve["/uploads 정적 서빙 (sandbox CSP)"]
    static["정적 파일 · SPA 폴백"]
  end

  subgraph db["PostgreSQL"]
    tables["테이블 (sqlx)"]
    crypto["pgcrypto (bcrypt · sha256)"]
  end

  storage["업로드 저장소 (UPLOAD_DIR)"]
  ext["외부 사이트 · GitHub API"]

  client --> comp
  comp --> api
  comp --> upserve
  comp --> static
  api --> csrf
  csrf --> sess
  sess --> tables
  sess --> crypto
  sess --> storage
  sess --> unfurl
  unfurl --> ext
  upserve --> storage
```

세션 토큰은 `pgcrypto`로 만든 32바이트 난수(64자리 16진수)이며, 원문은 `sid` 쿠키(`HttpOnly`, `SameSite=Lax`, 30일)에만 두고 DB에는 sha256 해시만 저장한다. `GET`·`HEAD`·`OPTIONS` 외의 `/api` 요청은 `x-log-study` 헤더가 없으면 차단한다. 로그인 실패는 ID별로 10분에 8회까지 제한하며, 없는 ID에도 동일한 bcrypt 연산을 수행해 ID 존재 여부를 숨긴다. 업로드 파일은 헤더로 형식·크기를 검사해 `UPLOAD_DIR`에 sha256 이름으로 저장하고 `/uploads`에서 `nosniff`·`sandbox` CSP 헤더로 제공한다. 비밀번호 찾기 토큰도 원문은 요청한 브라우저에만 두고 DB에는 sha256 해시만 저장한다. `/api/unfurl`은 리다이렉트마다 DNS와 공인 IP를 검사해 내부망 요청을 막고 결과를 `link_previews`에 캐시한다.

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

`migrations/0001_init.sql` ~ `0007_challenge_solvers.sql` 기준 핵심 컬럼과 관계다.

```mermaid
erDiagram
  members {
    bigserial id PK
    text login_id UK
    text password_hash
    text display_name
    integer graduation_year "기수를 받는 해"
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
    smallint difficulty "1~30, Bit V ~ Tera I"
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

  uploads {
    text sha256
    bigint member_id FK
    text mime
    bigint size "최대 10 MiB"
    integer width
    integer height
    timestamptz created_at
  }

  link_previews {
    text url PK
    jsonb data
    timestamptz fetched_at
  }

  comments {
    bigserial id PK
    bigint notice_id FK "셋 중 하나만"
    bigint challenge_id FK
    bigint log_id FK
    bigint parent_id FK "답글 대상"
    bigint author_id FK
    timestamptz created_at
    timestamptz deleted_at "소프트 삭제"
  }

  awards {
    bigserial id PK
    text title
    text event
    date awarded_on
    text team
    bigint created_by FK
  }

  award_members {
    bigint award_id PK,FK
    bigint member_id PK,FK
    integer position
  }

  difficulty_votes {
    bigint challenge_id PK,FK
    bigint member_id PK,FK
    smallint level "1~30"
  }

  log_collaborators {
    bigint log_id PK,FK
    bigint member_id PK,FK
    text status "pending / accepted"
  }

  password_resets {
    bigserial id PK
    bigint member_id FK
    bytea token_hash UK "sha256"
    text code "확인 코드 6자리"
    text status "pending / approved / rejected / done / canceled"
    bigint decided_by FK
    timestamptz expires_at
  }

  members ||--o{ sessions : "세션"
  members ||--o{ notices : "작성"
  members ||--o{ challenges : "출제"
  members ||--o{ participations : "도전"
  challenges ||--o{ participations : "참여"
  members ||--o{ logs : "기록"
  challenges ||--o{ logs : "소속"
  members ||--o{ uploads : "업로드"
  members ||--o{ comments : "댓글"
  notices |o--o{ comments : "댓글"
  challenges |o--o{ comments : "댓글"
  logs |o--o{ comments : "댓글"
  comments |o--o{ comments : "답글"
  members |o--o{ awards : "등록"
  awards ||--o{ award_members : "수상자"
  members ||--o{ award_members : "수상"
  members ||--o{ password_resets : "비밀번호 찾기"
  challenges ||--o{ difficulty_votes : "난이도 평가"
  members ||--o{ difficulty_votes : "평가"
  logs ||--o{ log_collaborators : "함께 푼 사람"
  members ||--o{ log_collaborators : "참조"
```

## 디자인 원칙

로고가 순수한 흑백이라 바탕도 흑(`#000`)·백(`#fff`)이고, 주 강조색은 코발트(`#2433FF`)이며, 어두운 배경에서는 밝은 변형(`#8D95FF`)을 쓴다. 바닥글은 코발트 띠로 검은 머리글·히어로와 대비를 주고, 로고 대신 `Keep logging▲` 글자로 끝맺는다(로고는 머리글과 히어로에만 둔다).

| 로고 조각 | UI 대응 |
|---|---|
| 점 `▲` | 메뉴 현재 위치, "진행 중", 연대기의 "지금", 바닥글 끝 |
| `l`의 45° 깎인 모서리 | 버튼·타일·칩 모서리, 히어로 아래 모서리 |
| `o`의 사선(`ø`) | "막힘", 경로 구분자, 화면 전환 방향, 히어로 배경 |
| `g`의 사각 속공간 | 구분점, 연대기의 기수 마디, 계보 마디 |
| `g`의 꼬리(체크) | "해결" |

설명용 군더더기 문구는 두지 않는다. 빈 화면과 오류에서만 다음 행동을 안내한다.

## 개발 시작하기

준비물: Rust stable(edition 2024), PostgreSQL 15+, Node.js

```sh
createdb log_study
LOG_STUDY_SEED=1 cargo run
```

서버는 `http://127.0.0.1:8080`에서 열리며 시작할 때 `migrations/` 스키마를 자동 적용한다. 예시 데이터가 필요 없으면 `LOG_STUDY_SEED=1` 없이 `cargo run`으로 실행한다.

| 환경 변수 | 기본값 | 설명 |
|---|---|---|
| `DATABASE_URL` | `postgres:///log_study?host=/tmp` | PostgreSQL 접속 주소 |
| `PORT` | `8080` | HTTP 서버 포트 (`127.0.0.1`에 바인드) |
| `WEB_DIR` | `web` | 정적 파일과 `index.html` 경로 |
| `UPLOAD_DIR` | `data/uploads` | 업로드한 이미지·GIF 저장 경로 (`/uploads`로 제공) |
| `GITHUB_TOKEN` | 미설정 | 설정 시 GitHub 링크 카드의 `api.github.com` 요청에 Bearer 인증 적용 |
| `LOG_STUDY_SEED` | 미설정 | `1`이면 회원이 없을 때 `seeds/seed.sql` 실행 |
| `FIRST_COHORT_YEAR` | `2027` | 1기 기수를 받는 기준 연도 |
| `COOKIE_SECURE` | 미설정 | `1`이면 세션 쿠키에 `Secure` 속성 추가 (HTTPS 환경) |
| `DISCORD_WEBHOOK_URL` | 미설정 | 설정 시 새 챌린지를 디스코드 웹훅으로 알림 (`https://discord.com/api/webhooks/…` 형식만 받음) |
| `SITE_URL` | 미설정 | 디스코드 알림의 챌린지 링크 앞부분 (예: `https://example.com`) |

### 테스트와 린트

```sh
cargo test
DATABASE_URL=... cargo test -- --include-ignored
node --test tests/md.test.mjs
cargo clippy --all-targets
```

- `cargo test`: DB 없이 실행되는 Rust 테스트.
- `DATABASE_URL=... cargo test -- --include-ignored`: DB가 필요한 테스트 포함.
- `node --test tests/md.test.mjs`: 프론트엔드 Markdown 테스트.
- `cargo clippy --all-targets`: 전체 타깃 린트 검사.

### 개발 규칙

- **직접 구현 우선**: 외부 라이브러리 없이 만들 수 있는 것은 직접 만든다. 백엔드는 `Cargo.toml`의 필수 크레이트와 PostgreSQL `pgcrypto`만 쓰고, 프론트엔드는 빌드 없는 바닐라 ES 모듈로 작성한다.
- **주석 금지**: 새로 쓰거나 고치는 코드에 주석을 넣지 않는다.
- **동적 SQL 금지**: 동적 SQL 문자열을 조합하지 않는다. `sqlx` 0.9 리터럴만 쓰고 값은 바인딩한다.

## 폴더 구조와 기능 추가

```text
src/
  main.rs          서버 시작, 환경 변수, 마이그레이션·시드, 정적 파일·업로드·SPA 폴백, index.html의 모듈 미리 받기(modulepreload)
  auth.rs          세션 쿠키, CSRF 미들웨어, 로그인 실패 제한
  standing.rs      학년·기수 계산 (서울 시각 기준)
  discord.rs       새 챌린지 디스코드 웹훅 알림
  api/             JSON API (account, recovery, members, notices, challenges, logs, chronicle, awards, comments, uploads, unfurl)
migrations/        PostgreSQL 스키마 (0001_init.sql ~ 0007_challenge_solvers.sql)
seeds/             개발용 예시 데이터 (seed.sql)
web/               빌드 없는 바닐라 ES 모듈 SPA (index.html, js/app.js, js/views/)
tests/             프론트엔드 Markdown 테스트 (md.test.mjs)
docs/icon.svg      README 아이콘
docs/screenshots/  화면 스크린샷
```

### 새 기능 추가

- **백엔드**: `src/api/<기능>.rs`를 만들고 `src/api/mod.rs`에 `mod <기능>;`과 `router()`의 `.merge(<기능>::router())` 한 줄을 더한다.
- **프론트엔드**: `web/js/views/<기능>.js`에서 `routes`를 내보내고 `web/js/app.js`에 `import` 한 줄과 `ROUTES` 등록을 더한다. `web/js/` 아래 새 모듈은 서버가 index.html에 modulepreload로 자동으로 넣으므로 따로 등록하지 않는다.

## 다음 할 일

- 챌린지 시리즈(순서 묶음)
- 회원별 진행표
- 검색 고도화
- 전체 Markdown 내보내기(백업)
- 통합 테스트 확충

## 언어 통계

`seeds/` 아래 파일은 예시 데이터이므로 `.gitattributes`에 `seeds/** linguist-vendored`를 두어 GitHub 언어 통계에서 제외했다.
