# log-study 개발 계획

동아리 웹 포털. 선배가 낸 과제를 후배가 풀고, 푼 과정을 기록으로 남긴다. 기록이 기수를 넘어 쌓여서 다음 후배의 출발점이 되는 것이 목표다.

## 1. 메뉴 이름

예시 구성(공지사항 · 과제 · 기록 공유)을 아래처럼 바꾼다.

| 예시 | 바꾼 이름 | 바꾼 이유 |
|---|---|---|
| 공지사항 | **공지** | 짧고 뜻이 그대로다. 바꿀 이유가 없어 줄이기만 한다. |
| 과제 | **챌린지** | "과제"는 한 학기 숙제처럼 들려 끝나면 잊힌다. 챌린지는 기수와 상관없이 남고, 누구나 언제든 도전하는 문제라는 뜻을 담는다. |
| 기록 공유 | **풀이 로그** | "기록 공유"는 무엇을 기록하는지 드러나지 않는다. 답만이 아니라 시도·실패·해결 과정을 남기는 곳임을 이름에서 보여 준다. 프로젝트 이름(log-study)과도 맞는다. |

연속성을 위해 메뉴는 아니지만 다음 두 개념을 처음부터 넣는다.

- **기수**: 회원마다 기수를 기록한다. 챌린지와 풀이 로그를 기수별로 볼 수 있다.
- **연결**: 풀이 로그는 반드시 챌린지 하나에 속한다. 챌린지 화면 아래에 역대 기수의 풀이 로그가 쌓인다. 후배는 챌린지를 열면 선배들이 어디서 막혔는지 바로 본다.

## 2. 기능 범위

### 1차 (MVP)

| 영역 | 기능 |
|---|---|
| 회원 | 가입(운영진 승인제), 로그인·로그아웃, 기수·역할(운영진/회원) |
| 공지 | 운영진 작성·수정·삭제, 상단 고정, 목록·상세 |
| 챌린지 | 운영진 출제·수정, 난이도·태그·분야, 목록 필터(분야·난이도·기수), 상세 + 연결된 풀이 로그 목록 |
| 풀이 로그 | 회원 작성·수정, Markdown 본문, 상태(진행 중/해결/막힘), 챌린지 연결, 댓글 |
| 공통 | 검색(제목·태그), 반응형 화면 |

### 2차 (이후)

- 챌린지 시리즈(입문 → 심화 순서 묶음), 회원별 진행표
- 풀이 로그 "도움이 됐어요" 표시, 운영진 추천 로그
- 기수 아카이브 페이지(기수별 활동 요약)
- 데이터 내보내기(전체 Markdown 백업) — 서버가 사라져도 기록이 남도록

## 3. 기술 선택

외부 라이브러리 없이 만들 수 있는 범위로 정한다. 후배가 물려받아도 의존성 업데이트 부담이 없어야 한다.

| 항목 | 선택 | 이유 |
|---|---|---|
| 런타임 | Node.js 22 LTS 이상 | 내장 모듈만으로 서버·DB·암호화가 된다 |
| 서버 | 내장 `node:http` + 직접 만든 라우터 | 프레임워크 없이 라우팅 수십 줄이면 된다 |
| DB | 내장 `node:sqlite` (SQLite 파일 하나) | 설치·운영이 없고 파일 복사로 백업된다 |
| 화면 | 서버에서 HTML을 만들어 보낸다 + 필요한 곳만 바닐라 JS | 빌드 단계가 없다 |
| Markdown | 필요한 문법만 직접 구현 (제목·목록·코드 블록·링크·강조) | 출력은 반드시 이스케이프 후 변환해 XSS를 막는다 |
| 인증 | `crypto.scrypt` 비밀번호 해시 + HttpOnly 세션 쿠키 + CSRF 토큰 | 내장 모듈로 충분하다 |
| 테스트 | 내장 `node:test` | |

## 4. 데이터 모델

```
users        id, login_id, password_hash, name, cohort(기수), role(admin|member), status(pending|active), created_at
sessions     id, user_id, csrf_token, expires_at
notices      id, author_id, title, body_md, pinned, created_at, updated_at
challenges   id, author_id, title, body_md, category, difficulty(1~5), tags, cohort, created_at, updated_at
logs         id, challenge_id, author_id, title, body_md, status(doing|solved|stuck), created_at, updated_at
comments     id, log_id, author_id, body, created_at
```

## 5. 폴더 구조

```
log-study/
  src/
    server.js        진입점
    router.js        라우팅
    db.js            스키마·마이그레이션·쿼리
    auth.js          해시·세션·CSRF
    markdown.js      Markdown → 안전한 HTML
    views/           HTML 템플릿 함수
    routes/          notices.js, challenges.js, logs.js, users.js
  public/            CSS, 작은 JS
  test/
  data/              SQLite 파일 (git에 올리지 않는다)
  PLAN.md  WORKFLOW.md  AGENTS.md  README.md
```

## 6. 개발 단계

| 단계 | 내용 | 완료 조건 |
|---|---|---|
| 0. 준비 | AGENTS.md(작업 규칙·기록 위치), README, `.gitignore`, git 초기화 | 저장소 첫 커밋 |
| 1. 뼈대 | 서버·라우터·정적 파일·공통 레이아웃·DB 스키마 | `npm start`로 빈 화면이 뜨고 DB 파일이 생긴다 |
| 2. 회원 | 가입·승인·로그인·세션·CSRF·권한 검사 | 미승인 회원은 글을 못 쓴다는 테스트 통과 |
| 3. 공지 | CRUD, 고정 | 운영진만 쓰기, 목록 정렬 테스트 통과 |
| 4. 챌린지 | CRUD, 필터, 상세 | 필터 조합 테스트 통과 |
| 5. 풀이 로그 | 작성·수정, Markdown, 상태, 댓글, 챌린지 상세에 연결 | XSS 입력이 그대로 출력되지 않는 테스트 통과 |
| 6. 검색·화면 | 검색, 반응형 CSS, 빈 상태 안내 | 모바일 폭 스크린샷 확인 |
| 7. 마무리 | 보안 검토, 백업 스크립트, 배포 문서 | 검토 지적 처리, README에 운영 방법 |

단계마다 WORKFLOW.md의 개발 절차(구현 → 테스트 → 슬롭 검사 → 검토 → 커밋)를 거친다.

## 7. 사용자가 정할 것

- 배포 위치: 동아리 서버, 학교 서버, 클라우드(VPS) 중 어디에 둘지. 정해지기 전까지는 로컬 실행 기준으로 만든다.
- GitHub에 올릴지, 공개/비공개 여부.
- 가입 방식: 운영진 승인제(기본) 대신 초대 코드를 쓸지.
