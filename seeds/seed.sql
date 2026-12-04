-- 개발 스터디 ".log" 포털 초기 시드 데이터 (1~4기, 현재 4기)
-- 이미 migrations/0001_init.sql이 적용된 빈 PostgreSQL DB에 한 번 실행한다.

BEGIN;

-- ============================================================================
-- 1. 회원 (members): 총 12명, 1~4기(기수당 2~4명), 기수마다 admin 1명
-- ============================================================================
INSERT INTO members (handle, name, cohort, role, created_at) VALUES
    -- 1기 (2023년 창립 기수, 2명)
    ('jihoon',  '한지훈', 1, 'admin',  '2023-03-02 10:00:00+09'),
    ('seoyeon', '박서연', 1, 'member', '2023-03-04 14:30:00+09'),
    -- 2기 (2024년, 3명)
    ('minjun',  '김민준', 2, 'admin',  '2024-03-04 11:00:00+09'),
    ('yujin',   '최유진', 2, 'member', '2024-03-06 15:20:00+09'),
    ('dohyun',  '정도현', 2, 'member', '2024-03-08 18:10:00+09'),
    -- 3기 (2025년, 3명)
    ('haeun',   '이하은', 3, 'admin',  '2025-03-03 10:30:00+09'),
    ('taeyang', '강태양', 3, 'member', '2025-03-05 13:45:00+09'),
    ('subin',   '윤수빈', 3, 'member', '2025-03-07 16:00:00+09'),
    -- 4기 (2026년 현재 기수, 4명)
    ('sihyun',  '조시현', 4, 'admin',  '2026-03-02 10:00:00+09'),
    ('yena',    '송예나', 4, 'member', '2026-03-04 11:20:00+09'),
    ('woojin',  '임우진', 4, 'member', '2026-03-05 14:00:00+09'),
    ('dabin',   '오다빈', 4, 'member', '2026-03-07 17:30:00+09');

-- ============================================================================
-- 2. 공지 (notices): 총 6개 (고정 2개)
-- ============================================================================
INSERT INTO notices (author_id, title, body, pinned, created_at) VALUES
(
    (SELECT id FROM members WHERE handle = 'jihoon'),
    '.log 1기 창립 및 스터디 운영 방식 안내',
    $md$## 안녕하세요, 개발 스터디 .log입니다

우리 스터디 이름인 `.log`에는 "완성된 정답보다 삽질과 해결의 기록을 남기자"는 뜻을 담았습니다. 한 학기 과제로 끝나 버리는 코드가 아니라, 다음 기수 후배가 꺼내 볼 수 있는 기록을 쌓는 것이 목표입니다.

## 기본 운영 규칙

- 매달 운영진이 1~2개의 **챌린지**를 출제합니다.
- 도전할 때는 풀이 로그 상태를 `doing`으로 두고, 해결하면 `solved`, 막히면 `stuck`으로 바꿉니다.
- 막힌 채로 남겨 둔 `stuck` 로그도 소중한 자료이므로 지우지 말아 주세요.

## 참고 링크

- 스터디 GitHub 조직: [github.com/dotlog-study](https://github.com/dotlog-study)
- 마크다운 작성 가이드: [CommonMark 스펙](https://commonmark.org/help/)$md$,
    false,
    '2023-03-10 18:00:00+09'
),
(
    (SELECT id FROM members WHERE handle = 'minjun'),
    '2기 개강 총회 및 1기 챌린지 아카이브 안내',
    $md$## 2기 합류를 환영합니다

1기 선배들이 남긴 챌린지 3개와 풀이 로그가 포털에 그대로 남아 있습니다. 새 챌린지를 기다리지 말고 1기 문제부터 편하게 열어 보세요.

## 개강 총회 일정

- 일시: 2024년 3월 15일(금) 오후 7시
- 장소: 공학관 304호 세미나실
- 준비물: 개인 노트북과 로컬 `git` 설정 확인

## 첫 주 추천 활동

1. 포털에서 `difficulty`가 1~2인 챌린지를 하나 골라 읽습니다.
2. 선배들의 풀이 로그에서 어떤 엣지 케이스가 있었는지 먼저 살펴봅니다.
3. 본인만의 언어나 접근법으로 풀이 로그를 `doing` 상태로 등록합니다.

자세한 커리큘럼 문서는 [2기 온보딩 위키](https://github.com/dotlog-study/handbook/wiki/cohort-2)에서 확인할 수 있습니다.$md$,
    false,
    '2024-03-12 18:30:00+09'
),
(
    (SELECT id FROM members WHERE handle = 'haeun'),
    '3기 정기 세션 일정과 풀이 로그 리뷰 규칙',
    $md$## 3기 정기 세션 안내

매주 목요일 오후 7시 30분에 90분간 정기 세션을 진행합니다. 앞 30분은 이번 주 `stuck` 로그를 함께 디버깅하고, 뒤 60분은 `solved` 로그 코드 리뷰로 채웁니다.

## 리뷰할 때 지켜 주세요

- "왜 이렇게 짰나요?" 대신 "이 조건에서 `O(N^2)`가 될 것 같은데 의도하신 걸까요?"처럼 근거를 붙입니다.
- 선배 로그를 참고해 해결했다면 본문에 어느 기수 누구의 로그에서 힌트를 얻었는지 적어 주세요.
- 벤치마크 수치나 에러 메시지는 인라인 `코드` 또는 코드 블록으로 원문 그대로 남깁니다.

세션 발표 순서표는 [3기 세션 스케줄](https://github.com/dotlog-study/handbook/wiki/cohort-3-sessions)에 매주 월요일 업데이트됩니다.$md$,
    false,
    '2025-03-14 19:00:00+09'
),
(
    (SELECT id FROM members WHERE handle = 'sihyun'),
    '[필독] .log 포털 이용 가이드 및 풀이 로그 작성 규칙',
    $md$## 포털의 핵심 구조

`.log` 포털은 **공지 · 챌린지 · 풀이 로그** 세 가지 메뉴로 이루어져 있습니다. 모든 풀이 로그는 반드시 하나의 챌린지에 연결되며, 1기부터 현재 4기까지의 기록이 시간순으로 쌓입니다.

## 풀이 로그 작성 권장 구성

1. **시도**: 어떤 언어·자료구조·가설로 접근했는지 적습니다.
2. **막힌 곳**: 실패한 테스트 입력, 에러 로그, 예상과 달랐던 동작을 숨기지 않고 남깁니다.
3. **해결 또는 다음 계획**: 수정한 핵심 코드와 검증 결과를 정리합니다. 아직 못 풀었다면 `stuck`이나 `doing` 상태로 다음 실험 계획을 적습니다.

## 상태 기준

- `doing`: 구현·벤치마크·리팩터링을 진행 중인 상태
- `solved`: 문제 요구사항과 엣지 케이스 검증을 모두 마친 상태
- `stuck`: 원인을 못 찾았거나 설계에서 막혀 다른 기수의 조언이 필요한 상태

포털 개선 제안이나 버그 제보는 [log-study 이슈 트래커](https://github.com/dotlog-study/log-study/issues)에 올려 주세요.$md$,
    true,
    '2026-03-10 18:00:00+09'
),
(
    (SELECT id FROM members WHERE handle = 'sihyun'),
    '2026 가을 학기 미니 해커톤 & 1~4기 합동 회고 신청',
    $md$## 가을 미니 해커톤 안내

4기 활동의 중간 점검을 겸해 1~3기 선배들과 함께하는 무박 해커톤을 엽니다. 기존 챌린지 중 `difficulty` 4~5 문제를 팀 단위로 격파하거나, 선배가 남긴 `stuck` 로그를 해결하는 트랙도 운영합니다.

## 행사 개요

- 일시: 2026년 10월 2일(금) 19:00 ~ 10월 3일(토) 11:00
- 대상: `.log` 1~4기 전체 회원 (졸업생 선배 환영)
- 제출물: 포털에 등록한 풀이 로그 링크 및 `README.md` 실행 방법

참가 신청은 9월 25일까지 [가을 해커톤 신청 폼](https://forms.dotlog.study/2026-autumn-hackathon)에서 작성해 주세요.$md$,
    false,
    '2026-09-07 19:00:00+09'
),
(
    (SELECT id FROM members WHERE handle = 'sihyun'),
    '[공지] 4기 겨울 방학 챌린지 마라톤 및 2026 결산 발표 안내',
    $md$## 2026년 4기 결산 발표가 다가옵니다

어느덧 4기 한 해를 마무리할 시점입니다. 12월 셋째 주 토요일에 열리는 결산 발표에서는 각자 올해 가장 기억에 남았던 `solved` 로그 1건과 아직 풀고 있는 `doing`/`stuck` 로그 1건을 10분씩 공유합니다.

## 발표 전 체크리스트

- 현재 `doing` 상태인 로그에 최근 시도 내역과 `updated_at`이 반영되도록 업데이트하기
- `stuck` 로그에는 재현 커맨드(`pytest`, `go test`, `node --test` 등)를 꼭 적어 두기
- 내년 5기 후배들이 바로 이어서 풀 수 있도록 참고 자료 링크 정리하기

## 겨울 챌린지 마라톤

- 기간: 2026년 12월 20일 ~ 2027년 1월 31일
- 목표: 1~4기 누적 챌린지 10개 중 미도전 분야 2개 이상 기록 남기기

발표 슬라이드 템플릿과 일정표는 [2026 결산 안내 페이지](https://github.com/dotlog-study/handbook/wiki/2026-wrapup)를 참고해 주세요.$md$,
    true,
    '2026-11-28 17:00:00+09'
);

-- ============================================================================
-- 3. 챌린지 (challenges): 총 10개
--    category: algorithm(2), web(2), systems(2), security(2), data(2)
--    difficulty: 1~5 각 2개씩 고르게 분포
--    cohort: 1기(3), 2기(3), 3기(2), 4기(2)
-- ============================================================================
INSERT INTO challenges (author_id, title, summary, body, category, difficulty, tags, cohort, created_at) VALUES
(
    (SELECT id FROM members WHERE handle = 'jihoon'),
    '로그 파일 에러 빈도 집계기',
    '서버 로그 텍스트에서 ERROR 등급 메시지의 유형별 빈도를 상위 K개까지 집계하는 CLI를 구현한다.',
    $md$## 문제 설명

웹 서버가 남긴 텍스트 로그 파일에서 `ERROR` 레벨의 로그만 골라 에러 코드별 발생 횟수를 집계하고, 빈도가 높은 상위 `K`개를 출력하는 CLI 도구를 만드세요.

실제 운영 로그에는 예외 스택 트레이스처럼 타임스탬프 없이 여러 줄로 이어지는 줄이 섞여 있습니다. 이런 보조 줄은 새 로그 항목으로 세지 말고 직전 로그에 속한 것으로 처리해야 합니다. 빈도가 같은 에러 코드는 사전순(오름차순)으로 정렬합니다.

## 입출력 예시

입력 파일 (`app.log`):

```text
2023-03-19T10:01:02Z INFO  [AUTH_OK] user=jihoon
2023-03-19T10:01:05Z ERROR [DB_TIMEOUT] query exceeded 3000ms
    at pool.query (/app/db.js:42:11)
    at async getMember (/app/member.js:18:5)
2023-03-19T10:01:09Z ERROR [RATE_LIMIT] ip=203.0.113.10
2023-03-19T10:01:12Z ERROR [DB_TIMEOUT] connection reset by peer
2023-03-19T10:01:15Z WARN  [CACHE_MISS] key=notice:1
```

실행 및 출력 (`K=2`):

```text
DB_TIMEOUT 2
RATE_LIMIT 1
```

## 힌트

- 파일 전체를 한 번에 메모리에 올리지 말고 줄 단위 스트림으로 읽으면 대용량 로그에서도 안전합니다.
- 정규표현식으로 `YYYY-MM-DDTHH:MM:SSZ LEVEL [CODE]` 형식을 먼저 검사하고, 매칭되지 않는 줄은 스택 트레이스나 손상된 줄로 안전하게 건너뛰세요.
- 윈도우 환경에서 생성된 로그의 UTF-8 BOM(`\ufeff`)이 첫 줄 앞에 붙어 파싱이 깨지는 경우도 점검해 보세요.$md$,
    'algorithm',
    1,
    ARRAY['구현', '문자열', '파싱'],
    1,
    '2023-03-20 19:00:00+09'
),
(
    (SELECT id FROM members WHERE handle = 'jihoon'),
    '조건부 요청(ETag)을 지원하는 정적 파일 서버',
    'ETag와 If-None-Match 헤더를 처리해 변경되지 않은 파일에 304 Not Modified를 반환하는 HTTP 서버를 만든다.',
    $md$## 문제 설명

지정한 디렉터리의 정적 파일을 서빙하되, HTTP 조건부 요청(`ETag`, `If-None-Match`)을 정확히 지원하는 웹 서버를 직접 구현하세요. 외부 정적 서빙 미들웨어 없이 표준 HTTP 모듈만으로 작성하는 것이 목표입니다.

클라이언트가 보낸 `If-None-Match` 값과 현재 파일의 `ETag`가 일치하면 본문 없이 `304 Not Modified`를 반환해야 합니다. 또한 요청 경로에 `../` 같은 상위 디렉터리 탐색 문자열이 포함되어 지정 루트 밖의 파일에 접근하려는 시도는 `403 Forbidden`으로 차단해야 합니다.

## 입출력 예시

첫 번째 요청:

```http
GET /assets/logo.svg HTTP/1.1
Host: localhost:8080

HTTP/1.1 200 OK
Content-Type: image/svg+xml
ETag: W/"4b2-1870c8a4f10"
Cache-Control: public, max-age=60

<svg ...>...</svg>
```

두 번째 요청 (동일한 ETag 전달):

```http
GET /assets/logo.svg HTTP/1.1
Host: localhost:8080
If-None-Match: W/"4b2-1870c8a4f10"

HTTP/1.1 304 Not Modified
ETag: W/"4b2-1870c8a4f10"
```

## 힌트

- `ETag` 값은 반드시 큰따옴표(`"..."`)로 감싸야 하며, 약한 비교(Weak comparison) 시 `W/` 접두사를 떼고 비교합니다.
- `If-None-Match` 헤더에는 쉼표로 구분된 여러 ETag나 와일드카드(`*`)가 들어올 수 있습니다.
- `304` 응답에 실수로 바디를 쓰면 일부 HTTP 클라이언트(`curl`, 프록시)가 연결을 끊지 못해 지연이 발생합니다.$md$,
    'web',
    2,
    ARRAY['HTTP', 'REST', '캐싱'],
    1,
    '2023-05-15 20:00:00+09'
),
(
    (SELECT id FROM members WHERE handle = 'jihoon'),
    'O(1) LRU 캐시와 TTL 만료 구현',
    '조회와 갱신이 모두 O(1)에 동작하면서 항목별 TTL 만료를 지원하는 인메모리 LRU 캐시를 설계한다.',
    $md$## 문제 설명

최대 용량 `capacity`를 가지는 인메모리 캐시를 구현하세요. `get(key)`와 `put(key, value, ttl_ms)` 연산은 평균 `O(1)` 시간 복잡도로 동작해야 합니다.

캐시가 가득 찬 상태에서 새 키를 넣을 때는 가장 오래 사용되지 않은(LRU) 항목을 제거합니다. 단, `ttl_ms`가 지나 만료된 항목은 `get` 시 존재하지 않는 것으로 취급해야 하며, 가능하면 새 항목을 넣을 때 유효한 항목보다 만료된 항목이 먼저 정리되도록 설계해 보세요.

## 입출력 예시

```text
cache = LRUCache(capacity=2)
cache.put("a", 1, ttl_ms=100)   # t=0
cache.put("b", 2, ttl_ms=500)   # t=10
cache.get("a")                  # t=50  -> 1 (a가 최신으로 이동)
cache.put("c", 3, ttl_ms=500)   # t=60  -> b 제거 (a, c 유지)
cache.get("b")                  # t=70  -> None
cache.get("a")                  # t=120 -> None (TTL 100ms 만료)
```

## 힌트

- 표준 라이브러리의 순서 보장 맵 대신 해시 테이블과 이중 연결 리스트(더미 `head`/`tail` 노드 포함)를 직접 조합해 보면 경계 버그를 확실히 잡을 수 있습니다.
- 시간을 시스템 시계(`Date.now()`, `time.Now()`)에 직접 의존하지 말고 주입 가능한 클록 인터페이스로 빼두면 단위 테스트가 빠르고 결정적으로 돌아갑니다.
- `get` 시점의 지연 만료(lazy expiration)만 두면 한 번도 다시 읽지 않는 만료 키가 메모리를 계속 차지할 수 있으므로, 주기적 샘플링 정리 전략도 함께 고민해 보세요.$md$,
    'systems',
    3,
    ARRAY['LRU', '메모리', '자료구조'],
    1,
    '2023-09-18 19:30:00+09'
),
(
    (SELECT id FROM members WHERE handle = 'minjun'),
    '안전한 Markdown 렌더러와 XSS 방어',
    '제목·목록·코드 블록·링크를 HTML로 변환하되 스크립트 삽입과 위험 URL 스킴을 차단하는 렌더러를 만든다.',
    $md$## 문제 설명

동아리 포털에서 회원이 작성한 풀이 로그를 브라우저에 안전하게 표시하기 위한 경량 Markdown-to-HTML 변환기를 구현하세요. 외부 Markdown 라이브러리 없이 직접 구현하며, 다음 문법을 지원해야 합니다.

- 제목(`#`, `##`, `###`), 순서 없는 목록(`-`), 인라인 코드(`` `...` ``), 펜스 코드 블록(```` ``` ````), 강조(`**...**`), 링크(`[텍스트](URL)`)

가장 중요한 요구사항은 **보안**입니다. 사용자가 입력한 원시 HTML 태그(`<script>`, `<img onerror=...>`)는 반드시 이스케이프되어야 하고, 링크의 `href`에는 `http://`, `https://`, `mailto:` 및 안전한 상대 경로만 허용해야 합니다.

## 입출력 예시

입력 Markdown:

```markdown
## 테스트
<script>alert(1)</script>
[클릭](javascript:alert(1))
[정상 링크](https://example.com)
```

기대 HTML 출력:

```html
<h2>테스트</h2>
<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>
<p><a href="#" rel="noopener noreferrer">클릭</a></p>
<p><a href="https://example.com" rel="noopener noreferrer">정상 링크</a></p>
```

## 힌트

- 변환 순서를 "HTML 특수문자 이스케이프 → 블록 단위 토큰화(코드 블록 우선) → 인라인 변환"으로 잡으면 코드 블록 안의 `**`나 `<tag>`가 잘못 해석되는 사고를 막을 수 있습니다.
- 공격자는 `java&#x09;script:alert(1)`처럼 HTML 엔티티나 제어 문자를 섞어 프로토콜 필터를 우회하려 합니다. 제어 문자를 제거한 뒤 URL 파서로 `protocol`을 검증하세요.
- 중첩된 `*`나 `[` 문자를 수백 개 넣었을 때 정규표현식 역추적(ReDoS)으로 CPU가 멈추지 않는지도 꼭 테스트해 보세요.$md$,
    'security',
    2,
    ARRAY['XSS', 'Markdown', '이스케이프'],
    2,
    '2024-03-25 19:00:00+09'
),
(
    (SELECT id FROM members WHERE handle = 'minjun'),
    '기수별 주간 활동 리텐션 SQL 분석',
    'PostgreSQL CTE와 윈도우 함수를 활용해 기수별 첫 로그 작성 이후 N주차 잔존율을 계산한다.',
    $md$## 문제 설명

`.log` 포털의 `members`와 `logs` 테이블을 바탕으로 기수(`cohort`)별 주간 활동 리텐션 표를 뽑는 단일 PostgreSQL 쿼리를 작성하세요.

각 회원이 처음으로 풀이 로그를 남긴 주를 `0주차(week_offset = 0)`로 정의합니다. 이후 `1주차`, `2주차`, ..., `8주차`에 최소 1개 이상의 로그를 작성한 고유 회원 수와 0주차 대비 잔존율(`%`)을 기수별로 집계해야 합니다. 로그가 한 건도 없는 주차도 결과에서 누락되지 않고 `0명 (0.0%)`으로 표시되어야 합니다.

## 입출력 예시

```text
cohort | week_offset | active_members | retention_pct
-------+-------------+----------------+--------------
     1 |           0 |             12 |         100.0
     1 |           1 |              9 |          75.0
     1 |           2 |              7 |          58.3
     2 |           0 |             15 |         100.0
     2 |           1 |             12 |          80.0
```

## 힌트

- `generate_series(0, 8)`으로 주차 뼈대를 먼저 만들고 `LEFT JOIN`하면 활동이 0건인 주차도 빠지지 않습니다.
- 한 회원이 같은 주에 로그를 3번 써도 1명으로 세어야 하므로 `COUNT(DISTINCT author_id)`를 사용하세요.
- `TIMESTAMPTZ`에 바로 `date_trunc('week', created_at)`을 걸면 세션 타임존(보통 UTC) 기준으로 주 경계가 잘립니다. 한국 시간(`Asia/Seoul`) 기준 월요일 00:00으로 맞추려면 `AT TIME ZONE` 변환을 확인하세요.$md$,
    'data',
    3,
    ARRAY['SQL', '윈도우함수', 'PostgreSQL'],
    2,
    '2024-06-10 20:00:00+09'
),
(
    (SELECT id FROM members WHERE handle = 'minjun'),
    '환승 패널티가 있는 캠퍼스 셔틀 최단 경로',
    '노선 변경 시 환승 패널티가 추가되는 셔틀 네트워크에서 출발지부터 목적지까지의 최소 소요 시간과 경로를 구한다.',
    $md$## 문제 설명

캠퍼스 내 `N`개의 정류장을 연결하는 여러 개의 셔틀 노선이 있습니다. 각 구간은 `(출발 정류장, 도착 정류장, 노선 번호, 소요 시간)`으로 주어집니다. 같은 노선을 계속 타고 이동하면 구간 소요 시간만 더해지지만, 다른 노선으로 갈아탈 때는 정류장마다 정해진 환승 패널티 `P`분이 추가로 듭니다.

출발 정류장 `S`에서 목적지 `T`까지 가는 최소 소요 시간과 실제 경유 정류장 목록을 출력하세요. 단, 출발 정류장에서 처음 버스를 탈 때는 환승 패널티를 부과하지 않습니다.

## 입출력 예시

입력 (`N=4, P=5, S=1, T=4`):

```text
1 2 L1 4
2 4 L1 12
1 2 L2 5
2 3 L2 3
3 4 L1 3
```

출력:

```text
min_time: 16
path: 1 -> 2 -> 4 (lines: L1 -> L1)
```

(설명: `1 -> 2 -> 3 -> 4`는 구간 합은 `11`분이지만 3번 정류장에서 `L2 -> L1` 환승 패널티 5분이 추가되어 `16`분입니다. 동일 시간이면 환승 횟수가 적은 경로를 우선합니다.)

## 힌트

- 정점을 단순 정류장 `u`로만 두면 "어떤 노선을 타고 `u`에 도착했는지"에 따라 다음 간선 비용이 달라져 일반 다익스트라의 최적 부분 구조가 깨집니다.
- 상태를 `(정류장, 현재 노선)`으로 확장하고 우선순위 큐를 돌리세요.
- 보너스 과제: 정류장별 셔틀 배차 시간표가 주어져 대기 시간까지 계산해야 하는 확장 버전도 도전해 보세요.$md$,
    'algorithm',
    4,
    ARRAY['그래프', '다익스트라', '최단경로'],
    2,
    '2024-10-07 19:30:00+09'
),
(
    (SELECT id FROM members WHERE handle = 'haeun'),
    '대용량 출석 CSV 정제 파이프라인',
    '표기 형식이 뒤섞인 수십만 행의 출석 CSV를 낮은 메모리로 스트리밍 정제하고 정규화된 파일을 생성한다.',
    $md$## 문제 설명

역대 기수 세미나 출석 기록이 여러 스프레드시트에서 합쳐지면서 날짜 형식, 학번 공백, 쉼표가 포함된 메모 컬럼 등이 제각각인 대형 CSV 파일이 되었습니다.

메모리 사용량을 `64MB` 이하로 유지하면서 입력 CSV를 스트리밍으로 읽어 다음 규칙대로 정제하는 파이프라인을 작성하세요.

1. 날짜(`2025.04.01`, `2025/4/1`, `2025-04-01`)를 모두 ISO-8601(`YYYY-MM-DD`)로 통일합니다.
2. `(날짜, 회원 handle)`이 중복된 행은 가장 마지막 유효 행 하나만 남깁니다.
3. 필수 필드가 비어 있거나 파싱이 불가능한 행은 건너뛰되, 별도 `rejected.csv`에 원본 줄 번호와 사유를 기록합니다.

## 입출력 예시

입력 (`attendance_raw.csv`):

```csv
date,handle,status,memo
2025.4.3, taeyang ,present,"발표 준비 완료, 슬라이드 제출"
2025/04/03,subin,late,버스 지연
invalid-date,haeun,present,오타
```

출력 (`attendance_clean.csv`):

```csv
date,handle,status,memo
2025-04-03,taeyang,present,"발표 준비 완료, 슬라이드 제출"
2025-04-03,subin,late,버스 지연
```

## 힌트

- 문자열 `split(',')`로 CSV를 나누면 큰따옴표 안의 쉼표(`"발표 준비 완료, 슬라이드 제출"`)에서 컬럼이 밀립니다. 표준 CSV 파서(`csv.DictReader`, Go `encoding/csv` 등)를 사용하세요.
- 출력 파일도 한 줄씩 바로 `flush`하기보다 버퍼링된 라이터(`bufio.Writer` 등)를 쓰면 I/O 속도가 크게 올라갑니다.$md$,
    'data',
    1,
    ARRAY['CSV', '정규화', '스트리밍'],
    3,
    '2025-04-07 19:00:00+09'
),
(
    (SELECT id FROM members WHERE handle = 'haeun'),
    'Append-Only 로그 기반 미니 KV 스토어',
    'Bitcask 구조의 Append-Only 데이터 파일과 인메모리 인덱스, 크래시 복구, Compaction을 구현한다.',
    $md$## 문제 설명

디스크에 영속 저장되는 경량 Key-Value 스토어를 Bitcask 논문 아이디어에 따라 직접 구현하세요. 지원하는 연산은 `PUT(key, value)`, `GET(key)`, `DELETE(key)` 세 가지입니다.

모든 쓰기와 삭제(Tombstone 레코드)는 파일 끝에만 순차 추가(Append-Only)하며, 메모리에는 `key -> (파일 ID, 오프셋, 레코드 크기)` 해시 인덱스를 유지해 단 한 번의 디스크 시크로 `GET`을 처리합니다. 프로세스가 강제 종료(`SIGKILL`)되었다가 재시작해도 데이터 파일을 스캔해 인덱스를 복구하고, 손상된 마지막 레코드를 감지해야 합니다.

## 입출력 예시

레코드 바이너리 프레임 예시:

```text
+------------+------------+------------+----------+-------+---------+
| CRC32 (4B) | Flags (1B) | KeyLen(4B) | ValLen(4B)| Key   | Value   |
+------------+------------+------------+----------+-------+---------+
```

CLI 동작 예시:

```bash
$ ./minikv put cohort:3 "haeun,taeyang,subin"
OK
$ ./minikv get cohort:3
haeun,taeyang,subin
$ ./minikv compact
compacted: 2 segments -> 1 segment (reclaimed 4820 bytes)
```

## 힌트

- 단일 파일에 쓰면서 동시에 Compaction을 수행하면 복사 도중 들어온 최신 `PUT`/`DELETE`가 유실되기 쉽습니다. 일정 크기마다 파일(세그먼트)을 닫고 새 활성 파일로 로테이션한 뒤, 닫힌 세그먼트만 병합하세요.
- 재시작 시 파일 끝에서 쓰다가 끊긴(torn write) 레코드를 만나면 CRC32 불일치를 감지하고 해당 오프셋으로 `truncate`해 안전하게 복구할 수 있습니다.
- 키가 수십만 개로 늘어나면 재시작 스캔이 느려지므로, 세그먼트별 요약 인덱스(`.hint` 파일) 생성까지 확장해 보세요.$md$,
    'systems',
    5,
    ARRAY['동시성', 'WAL', '스토리지'],
    3,
    '2025-09-15 20:00:00+09'
),
(
    (SELECT id FROM members WHERE handle = 'sihyun'),
    '분산 환경 대응 토큰 버킷 Rate Limiter',
    '다중 서버 인스턴스에서도 정확하게 동작하는 Redis 기반 토큰 버킷 Rate Limiter 미들웨어를 구현한다.',
    $md$## 문제 설명

API 서버가 2대 이상으로 수평 확장된 환경에서 클라이언트별 요청 횟수를 제한하는 **토큰 버킷(Token Bucket)** Rate Limiter를 구현하세요.

클라이언트 식별자(API 키 또는 IP)마다 버킷 용량 `capacity`와 초당 충전 속도 `refill_rate`를 설정합니다. 요청이 허용되면 `X-RateLimit-Remaining` 헤더를 내려주고, 토큰이 부족하면 `429 Too Many Requests`와 함께 다음 토큰이 충전될 때까지 기다려야 하는 초 단위 `Retry-After` 헤더를 반환해야 합니다.

## 입출력 예시

제한 초과 시 HTTP 응답:

```http
HTTP/1.1 429 Too Many Requests
Content-Type: application/json
X-RateLimit-Limit: 10
X-RateLimit-Remaining: 0
Retry-After: 2

{"error":"rate_limit_exceeded","retry_after_seconds":2}
```

동시성 테스트 기준:

```bash
# capacity=10인 상태에서 20개 요청을 동시에 전송
# 정확히 10개만 200 OK, 나머지 10개는 429 응답이어야 함
```

## 힌트

- 애플리케이션에서 Redis `GET` → 계산 → `SET` 순서로 처리하면 동시 요청이 같은 잔여 토큰을 읽어 제한을 초과하는 경쟁 상태(Race Condition)가 발생합니다. Redis Lua 스크립트(`EVALSHA`)로 읽기·충전·차감을 원자적으로 묶으세요.
- 각 서버의 로컬 시계가 미세하게 다를 수 있으므로 가능하면 Redis 서버 시각(`redis.call('TIME')`)을 기준으로 경과 시간을 계산하세요.
- 한 번 요청하고 사라진 IP 키가 Redis 메모리를 영원히 차지하지 않도록 버킷이 가득 차는 시간만큼 TTL(`PEXPIRE`)을 설정하세요.$md$,
    'web',
    4,
    ARRAY['RateLimit', '토큰버킷', '미들웨어'],
    4,
    '2026-04-06 19:00:00+09'
),
(
    (SELECT id FROM members WHERE handle = 'sihyun'),
    'Timing Attack에 안전한 세션 인증과 CSRF 검증',
    'scrypt 비밀번호 해싱, 상수 시간 비교, 세션 고정 방어 및 CSRF 토큰 검증을 포함한 인증 모듈을 설계한다.',
    $md$## 문제 설명

`.log` 포털 2차 인증 도입을 앞두고, 보안 취약점이 없는 세션 기반 인증 및 CSRF 방어 모듈을 직접 구현하세요.

다음 네 가지 보안 요구사항을 모두 충족하고, 각각의 공격 시나리오를 막아내는 자동화 테스트를 작성해야 합니다.

1. 비밀번호는 사용자별 랜덤 솔트와 `scrypt`(또는 `Argon2id`)로 해시하고, 검증 시 상수 시간 비교(`timingSafeEqual`)를 사용합니다.
2. 로그인 성공 시 기존 세션 ID를 반드시 폐기하고 새 세션 ID를 발급해 **세션 고정 공격(Session Fixation)**을 차단합니다.
3. 세션 쿠키는 `HttpOnly`, `SameSite=Lax`, `Path=/` 속성(프로덕션에서는 `Secure` 포함)을 지정합니다.
4. 상태 변경 요청(`POST`, `PUT`, `DELETE`)은 세션에 바인딩된 CSRF 토큰을 상수 시간으로 검증합니다.

## 입출력 예시

보안 응답 헤더 및 검증 실패 응답:

```http
POST /auth/login HTTP/1.1
...

HTTP/1.1 200 OK
Set-Cookie: sid=9f8a7c...; Path=/; HttpOnly; SameSite=Lax
Content-Type: application/json

{"ok":true,"csrfToken":"4c1d2e..."}
```

```http
POST /api/logs HTTP/1.1
Cookie: sid=9f8a7c...
X-CSRF-Token: invalid-token

HTTP/1.1 403 Forbidden
{"error":"invalid_csrf_token"}
```

## 힌트

- `crypto.timingSafeEqual(a, b)`는 두 버퍼의 길이가 다르면 `false` 대신 예외(`RangeError`)를 던집니다. 비교 전에 두 값을 동일한 길이의 HMAC 다이제스트로 변환하거나 길이를 안전하게 처리하세요.
- 로그인 경로(`/auth/login`)에서 쿠키를 발급할 때 `Path=/`를 명시하지 않으면 브라우저가 쿠키 경로를 `/auth`로 제한해 `/api/*` 요청에 쿠키가 실리지 않을 수 있습니다.$md$,
    'security',
    5,
    ARRAY['인증', 'CSRF', '세션', '암호화'],
    4,
    '2026-09-14 20:00:00+09'
);

-- ============================================================================
-- 4. 풀이 로그 (logs): 총 30개 (solved 15, doing 9, stuck 6)
-- ============================================================================
INSERT INTO logs (challenge_id, author_id, title, body, status, created_at, updated_at) VALUES
-- [C1] 로그 파일 에러 빈도 집계기 (1기 -> 2기 -> 4기)
(
    (SELECT id FROM challenges WHERE title = '로그 파일 에러 빈도 집계기'),
    (SELECT id FROM members WHERE handle = 'seoyeon'),
    '정규표현식과 Counter로 첫 챌린지 완료',
    $md$## 시도

1기 첫 챌린지라 가장 손에 익은 Python 표준 라이브러리만으로 풀어 보기로 했다. 각 줄을 공백으로 쪼개 `parts[1] == "ERROR"`일 때 대괄호 안의 코드를 뽑아 `collections.Counter`에 누적하는 단순한 구조로 시작했다.

테스트용 짧은 샘플 파일에서는 바로 기대 결과가 나왔고, `sorted(counts.items(), key=lambda x: (-x[1], x[0]))`로 빈도 내림차순·코드 사전순 정렬까지 한 번에 맞췄다.

## 막힌 곳

실제 서버 로그처럼 JavaScript 예외 스택 트레이스가 4~5줄씩 딸려 나오는 입력을 넣자마자 `IndexError`가 터졌다. 게다가 스택 트레이스 문자열 안에 우연히 `ERROR` 단어가 들어간 줄을 새 에러로 잘못 집계하는 버그도 발견했다.

공백 기준 `split()`만 믿고 줄의 앞부분 형식을 검증하지 않은 것이 원인이었다.

## 해결

줄 시작 부분에 ISO-8601 타임스탬프와 로그 레벨, 대괄호 에러 코드가 모두 매칭되는 정규표현식을 고정해 보조 스택 트레이스 줄을 자연스럽게 무시하도록 바꿨다.

```python
import re
from collections import Counter

LOG_LINE = re.compile(r"^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z\s+(INFO|WARN|ERROR)\s+\[([A-Z0-9_]+)\]")

def count_errors(path: str, top_k: int) -> list[tuple[str, int]]:
    counts: Counter[str] = Counter()
    with open(path, "r", encoding="utf-8") as f:
        for line in f:
            m = LOG_LINE.match(line)
            if m and m.group(1) == "ERROR":
                counts[m.group(2)] += 1
    return sorted(counts.items(), key=lambda kv: (-kv[1], kv[0]))[:top_k]
```

스택 트레이스 20줄이 섞인 더미 로그와 빈 파일, `K`가 고유 에러 수보다 큰 경계 케이스까지 단위 테스트로 검증해 마무리했다.$md$,
    'solved',
    '2023-03-25 22:10:00+09',
    '2023-03-26 11:20:00+09'
),
(
    (SELECT id FROM challenges WHERE title = '로그 파일 에러 빈도 집계기'),
    (SELECT id FROM members WHERE handle = 'yujin'),
    '1기 선배 로그 보고 멀티라인 예외부터 챙겨서 스트리밍 파서 구현',
    $md$## 시도

2기 첫 주 온보딩으로 1기 문제를 열었다. 1기 박서연(`seoyeon`) 선배의 풀이 로그에서 `split()` 대신 타임스탬프 정규표현식으로 스택 트레이스 줄을 걸러낸 기록을 먼저 읽고 출발해 초반 시행착오를 크게 줄였다.

단순히 따라 쓰기보다 500MB짜리 가상 로그 파일을 만들어 메모리 사용량을 재 보며 제너레이터 기반 스트리밍 파서로 설계했다.

## 막힌 곳

Windows에서 만든 샘플 로그를 넣었을 때 첫 번째 줄의 에러가 집계에서 통째로 빠지는 이상한 현상을 겪었다. `repr(line)`을 찍어 보니 파일 맨 앞에 눈에 안 보이는 UTF-8 BOM(`\ufeff`)이 붙어 있어 정규표현식의 `^` 앵커와 매칭되지 않고 있었다.

또한 운영 로그 중간에 깨진 바이트 시퀀스가 한 줄 섞여 있었는데 `UnicodeDecodeError`로 프로세스가 그대로 죽어 버렸다.

## 해결

파일을 열 때 `encoding="utf-8-sig"`로 BOM을 자동 제거하고 `errors="replace"` 옵션을 추가해 깨진 문자가 들어와도 해당 줄만 안전하게 처리하도록 수정했다.

```python
def iter_error_codes(path: str):
    with open(path, "r", encoding="utf-8-sig", errors="replace") as fp:
        for line in fp:
            match = LOG_PATTERN.match(line)
            if match and match.group("level") == "ERROR":
                yield match.group("code")
```

500MB 더미 로그(약 480만 줄)에서 최대 RSS 메모리가 18MB 수준으로 유지되었고, 전체 처리 시간은 3.1초로 측정됐다.$md$,
    'solved',
    '2024-03-19 21:05:00+09',
    '2024-03-20 09:40:00+09'
),
(
    (SELECT id FROM challenges WHERE title = '로그 파일 에러 빈도 집계기'),
    (SELECT id FROM members WHERE handle = 'yena'),
    'Node.js readline 스트림으로 입문 챌린지 풀이',
    $md$## 시도

4기 합류 후 첫 챌린지로 Python 선배들과 다르게 Node.js 내장 `fs.createReadStream`과 `node:readline`을 써서 풀어 보기로 했다. 2기 최유진(`yujin`) 선배 로그에서 본 UTF-8 BOM 문제와 스트리밍 처리 팁을 미리 체크리스트에 적어 두고 시작했다.

`Map<string, number>`에 에러 코드별 빈도를 누적한 뒤 CLI 인자로 받은 `K`만큼 출력하는 스크립트를 작성했다.

## 막힌 곳

빈도가 동일한 에러 코드들의 정렬 순서가 테스트 환경마다 간헐적으로 달라졌다. 원인을 찾아보니 비교 함수에서 `b[1] - a[1] || a[0].localeCompare(b[0])`를 썼는데, `localeCompare`는 시스템 로캘 설정에 따라 밑줄(`_`)과 알파벳 우선순위가 바뀔 수 있었다.

또한 첫 줄의 BOM을 `line.replace(/^\uFEFF/, "")`로 매 줄마다 호출하지 않고 첫 줄 플래그로만 정리하는 편이 깔끔했다.

## 해결

로캘에 영향을 받지 않는 코드 포인트 기준 비교(`a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0`)로 교체하고 `node:test`로 경계 테스트를 추가했다.

```javascript
import fs from "node:fs";
import readline from "node:readline";

const LINE_RE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z\s+(INFO|WARN|ERROR)\s+\[([A-Z0-9_]+)\]/;

export async function topErrors(filePath, k) {
  const counts = new Map();
  const rl = readline.createInterface({
    input: fs.createReadStream(filePath, { encoding: "utf8" }),
    crlfDelay: Infinity,
  });
  let first = true;
  for await (const raw of rl) {
    const line = first ? raw.replace(/^\uFEFF/, "") : raw;
    first = false;
    const m = LINE_RE.exec(line);
    if (m && m[1] === "ERROR") counts.set(m[2], (counts.get(m[2]) ?? 0) + 1);
  }
  return [...counts.entries()]
    .sort((a, b) => (b[1] - a[1]) || (a[0] < b[0] ? -1 : a[0] > b[0] ? 1 : 0))
    .slice(0, k);
}
```

CRLF 줄바꿈 파일과 BOM 포함 파일, 빈도 동률 케이스까지 모두 통과했다.$md$,
    'solved',
    '2026-03-18 20:30:00+09',
    '2026-03-19 15:10:00+09'
),

-- [C2] 조건부 요청(ETag)을 지원하는 정적 파일 서버 (1기 -> 2기 -> 3기)
(
    (SELECT id FROM challenges WHERE title = '조건부 요청(ETag)을 지원하는 정적 파일 서버'),
    (SELECT id FROM members WHERE handle = 'seoyeon'),
    'mtime + size 기반 약한 ETag와 304 응답 구현기',
    $md$## 시도

Node.js `node:http`와 `node:fs/promises`만 사용해 정적 파일 서버를 만들었다. 매 요청마다 파일 전체를 해싱하면 느릴 것 같아 `stat.size`와 `stat.mtimeMs`의 16진수 조합으로 약한 ETag(`W/"size-mtime"`)를 생성했다.

요청 헤더 `req.headers["if-none-match"]`가 현재 파일의 `etag`와 같으면 `304 Not Modified`를 반환하도록 분기를 넣었다.

## 막힌 곳

두 군데서 크게 막혔다. 첫째, `curl -H 'If-None-Match: "4b2-1870c8a4f10"'`처럼 클라이언트가 `W/` 접두사 없이 보냈을 때 단순 문자열 비교(`===`)가 실패해 계속 `200 OK`가 내려갔다.

둘째, `304`를 반환할 때 `res.writeHead(304, ...)` 뒤에 실수로 파일 스트림을 파이프하는 코드를 `return` 없이 흘려보냈더니 `curl`이 연결 종료를 기다리며 5초 넘게 멈춰 버렸다.

## 해결

RFC 9110의 약한 비교 규칙에 따라 양쪽 ETag에서 선행 `W/`만 제거해 비교하는 헬퍼 함수를 분리했고, `304` 응답 직후 반드시 `res.end()` 후 `return` 하도록 고쳤다.

```javascript
function normalizeTag(tag) {
  return tag.trim().replace(/^W\//, "");
}

function isEtagMatched(ifNoneMatch, currentEtag) {
  if (!ifNoneMatch) return false;
  if (ifNoneMatch.trim() === "*") return true;
  const target = normalizeTag(currentEtag);
  return ifNoneMatch.split(",").some((part) => normalizeTag(part) === target);
}
```

`curl -i`로 반복 요청을 보내 첫 요청은 `200`, 두 번째 요청은 본문 0바이트의 `304`, 파일을 `touch`로 수정한 직후에는 다시 `200`이 떨어지는 것까지 확인했다.$md$,
    'solved',
    '2023-05-24 23:15:00+09',
    '2023-05-26 14:00:00+09'
),
(
    (SELECT id FROM challenges WHERE title = '조건부 요청(ETag)을 지원하는 정적 파일 서버'),
    (SELECT id FROM members WHERE handle = 'minjun'),
    'Go net/http로 ETag + 경로 탐색 방어까지 추가',
    $md$## 시도

1기 박서연(`seoyeon`) 선배의 로그를 먼저 읽어 본 덕분에 `W/` 약한 비교와 `304` 응답 시 바디를 비워야 한다는 함정을 처음부터 피해 갈 수 있었다. 이번에는 Go `net/http`로 구현하면서 작은 정적 파일에는 SHA-256 강한 ETag를 붙이고 `mtime`이 바뀌지 않으면 해시 결과를 메모리에 캐싱했다.

## 막힌 곳

경로 탐색 공격(`/../../etc/passwd`)을 막으려고 `strings.Contains(r.URL.Path, "..")`만 검사했더니 URL 인코딩된 `%2e%2e%2f`나 중복 슬래시, 그리고 루트 디렉터리 이름이 `/srv/public`일 때 옆 디렉터리 `/srv/public-secret`까지 `strings.HasPrefix`를 통과해 버리는 허점이 드러났다.

또한 `If-None-Match`에 `"tag1", W/"tag2"`처럼 공백과 쉼표가 섞인 복수 태그가 들어올 때 파싱 테스트가 깨졌다.

## 해결

`filepath.Clean`으로 정규화한 절대 경로에 대해 `filepath.Rel(rootAbs, targetAbs)`을 계산해 결과가 `..`로 시작하면 즉시 `403 Forbidden`을 반환하도록 바꿨다.

```go
func safeJoin(rootAbs, reqPath string) (string, bool) {
	cleaned := filepath.Clean("/" + reqPath)
	full := filepath.Join(rootAbs, cleaned)
	rel, err := filepath.Rel(rootAbs, full)
	if err != nil || rel == ".." || strings.HasPrefix(rel, ".."+string(filepath.Separator)) {
		return "", false
	}
	return full, true
}
```

`httptest.NewServer`로 경로 우회 케이스 6종과 복수 ETag 매칭, `*` 와일드카드까지 테스트를 추가해 전부 통과시켰다.$md$,
    'solved',
    '2024-04-08 19:50:00+09',
    '2024-04-10 10:15:00+09'
),
(
    (SELECT id FROM challenges WHERE title = '조건부 요청(ETag)을 지원하는 정적 파일 서버'),
    (SELECT id FROM members WHERE handle = 'subin'),
    'If-Modified-Since와 ETag 우선순위 처리 중',
    $md$## 시도

2기 김민준(`minjun`) 선배 로그에서 `filepath.Rel` 경로 검증과 쉼표 구분 `If-None-Match` 파싱을 참고해 기본 요구사항을 먼저 구현했다. 여기서 한 걸음 더 나아가 `Last-Modified`와 `If-Modified-Since`까지 함께 지원하는 HTTP 캐싱 서버로 확장하고 있다.

RFC 9110 명세에 따르면 요청에 `If-None-Match`가 함께 있으면 `If-Modified-Since`는 무시하고 `ETag` 평가를 우선해야 한다.

## 막힌 곳

`If-Modified-Since`만 보낸 요청에서 파일이 전혀 바뀌지 않았는데도 계속 `200 OK`가 내려오는 버그에 걸렸다. 원인을 추적해 보니 파일 시스템의 `mtime`은 밀리초 단위(`1729251000482ms`)인데, HTTP-date(`Fri, 18 Oct 2026 11:30:00 GMT`)는 초 단위까지만 표현되어 `fileMtime > imsDate` 비교가 항상 참이 되고 있었다.

```javascript
// 밀리초를 버리지 않으면 같은 파일도 "더 최신"으로 오판한다
const fileSec = Math.floor(stat.mtimeMs / 1000) * 1000;
const imsTime = Date.parse(req.headers["if-modified-since"]);
if (!Number.isNaN(imsTime) && fileSec <= imsTime) {
  res.writeHead(304, baseHeaders);
  res.end();
  return;
}
```

## 다음 계획

초 단위 내림 처리는 적용했지만, 아직 `HEAD` 요청에서 `Content-Length`와 `ETag`를 유지한 채 바디를 생략하는 경로와 잘못된 형식의 `If-Modified-Since` 날짜 문자열을 무시하는 테스트가 남아 있다. 다음 주 세션 전까지 통합 테스트를 완성해 `solved`로 전환할 예정이다.$md$,
    'doing',
    '2026-10-18 22:00:00+09',
    '2026-11-25 18:40:00+09'
),

-- [C3] O(1) LRU 캐시와 TTL 만료 구현 (1기 -> 2기 -> 3기 -> 4기)
(
    (SELECT id FROM challenges WHERE title = 'O(1) LRU 캐시와 TTL 만료 구현'),
    (SELECT id FROM members WHERE handle = 'jihoon'),
    'HashMap + 이중 연결 리스트로 O(1) LRU와 Lazy TTL 구현',
    $md$## 시도

출제자 입장에서 먼저 기준 구현을 Go로 작성해 보았다. `map[string]*node`와 이중 연결 리스트를 조합해 `Get`과 `Put` 모두 포인터 조작만으로 `O(1)`에 끝나게 설계했다. 시간 의존성을 끊으려고 `now func() time.Time` 클록 함수를 생성자에서 주입받게 만들었다.

## 막힌 곳

처음에는 더미 노드 없이 `head`/`tail` 포인터를 `nil`로 관리했더니 `capacity == 1`일 때 노드 하나를 지우고 다시 삽입하는 과정에서 `nil` 역참조 패닉이 연달아 발생했다.

또 다른 함정은 TTL이었다. `a`가 이미 만료된 상태인데 아직 `Get("a")`가 호출되지 않았을 때 새 키를 `Put`하면, 만료된 `a`가 아니라 유효한 `b`가 LRU 끝단에 있다는 이유로 먼저 쫓겨나는 문제가 있었다.

## 해결

더미 `head`와 `tail` 센티넬 노드를 두니 연결 리스트 삽입·삭제 분기가 완전히 사라져 코드가 절반으로 줄었다. 그리고 `Put` 시 용량이 꽉 차 있으면 꼬리부터 만료된 노드를 먼저 제거하도록 정리했다.

```go
func (c *LRUCache) unlink(n *node) {
	n.prev.next = n.next
	n.next.prev = n.prev
}

func (c *LRUCache) pushFront(n *node) {
	n.prev = c.head
	n.next = c.head.next
	c.head.next.prev = n
	c.head.next = n
}
```

가짜 시계를 주입해 `capacity=1`, 만료 직전/직후 경계 시각, 동일 키 덮어쓰기 시 TTL 갱신까지 모두 테스트로 고정했다. 다만 10만 개 이상의 만료 키가 한 번도 읽히지 않을 때의 메모리 회수는 지연 만료 방식의 한계로 남아 있다.$md$,
    'solved',
    '2023-09-29 21:40:00+09',
    '2023-10-01 16:30:00+09'
),
(
    (SELECT id FROM challenges WHERE title = 'O(1) LRU 캐시와 TTL 만료 구현'),
    (SELECT id FROM members WHERE handle = 'dohyun'),
    'Rust로 이중 연결 리스트 짜다가 소유권에서 막힘',
    $md$## 시도

Rust 연습 겸 `unsafe` 없이 순수 안전 코드만으로 이중 연결 리스트 기반 LRU 캐시를 만들어 보기로 했다. 앞뒤 포인터와 해시맵이 같은 노드를 함께 가리켜야 해서 `Rc<RefCell<Node>>`와 `Weak<RefCell<Node>>` 조합을 선택했다.

## 막힌 곳

`get`에서 `HashMap`으로 노드를 찾은 뒤 `node.borrow_mut()`로 TTL을 검사하고 곧바로 `move_to_front`를 호출하자, 인접 노드나 `head`의 `RefCell`을 다시 가변 대여하면서 런타임 `BorrowMutError: already borrowed` 패닉이 터졌다.

특히 캐시에 노드가 1개뿐이거나 이미 맨 앞(`head.next`)에 있는 노드를 다시 `move_to_front`할 때 자기 자신을 두 번 `borrow_mut()`하는 지점을 피하기가 너무 까다로웠다.

```rust
// 이미 node가 가변 대여된 상태에서 prev/next 포인터를 바꾸려다 런타임 패닉 발생
pub fn get(&mut self, key: &str, now_ms: u64) -> Option<String> {
    let node = self.map.get(key)?.clone();
    if node.borrow().expires_at <= now_ms {
        self.remove_node(node); // 여기서 내부 borrow 충돌
        return None;
    }
    self.move_to_front(node.clone());
    Some(node.borrow().val.clone())
}
```

## 다음 계획

`Rc<RefCell<Node>>`를 계속 붙잡는 건 Rust와 싸우는 느낌이라 일단 `stuck`으로 남겨 둔다. 스터디에서 들은 대로 `Vec<Node>`에 노드를 보관하고 포인터 대신 `usize` 인덱스로 `prev`/`next`를 연결하는 아레나(Arena) 방식으로 구조를 갈아엎을지 고민 중이다.$md$,
    'stuck',
    '2024-05-14 23:45:00+09',
    '2024-05-16 01:10:00+09'
),
(
    (SELECT id FROM challenges WHERE title = 'O(1) LRU 캐시와 TTL 만료 구현'),
    (SELECT id FROM members WHERE handle = 'taeyang'),
    '2기 정도현 선배의 Rust 막힘 로그를 보고 인덱스 기반 아레나로 해결',
    $md$## 시도

Rust로 LRU를 풀려다가 2기 정도현(`dohyun`) 선배가 `Rc<RefCell<Node>>` 대여 충돌로 `stuck` 상태에 남긴 로그를 먼저 읽었다. 선배가 마지막에 적어 둔 아이디어대로 `Vec<Slot>` 배열에 노드를 저장하고 포인터 대신 `usize` 인덱스로 연결하는 아레나 방식과, 1기 한지훈(`jihoon`) 선배 로그의 센티넬 노드(인덱스 `0`은 head, `1`은 tail)를 합쳐 설계했다.

## 막힌 곳

아레나 자체는 `unsafe`도 `RefCell`도 없이 깔끔하게 컴파일되었다. 그런데 만료 키를 빠르게 정리하려고 `(expires_at, slot_idx)`를 최소 힙(`BinaryHeap`)에 함께 넣었더니 문제가 생겼다.

이미 LRU에서 쫓겨나 `free_list`로 반환된 슬롯 번호가 새 키에 재할당되었는데, 힙에 남아 있던 옛날 만료 이벤트가 뒤늦게 팝되면서 엉뚱한 새 키를 지워 버리는 ABA 버그가 발생한 것이다.

## 해결

각 슬롯에 단조 증가하는 `generation: u64` 세대 번호를 추가하고, 최소 힙 항목에도 `(expires_at, slot_idx, generation)`을 저장했다. 힙에서 꺼낼 때 현재 슬롯의 `generation`과 다르면 폐기된 이벤트로 보고 무시한다.

```rust
struct Node {
    key: String,
    val: String,
    expires_at: u64,
    generation: u64,
    prev: usize,
    next: usize,
}

fn evict_expired(&mut self, now_ms: u64) {
    while let Some(Reverse((exp, idx, gen))) = self.ttl_heap.peek().copied() {
        if exp > now_ms { break; }
        self.ttl_heap.pop();
        if self.nodes[idx].generation == gen && self.nodes[idx].alive {
            self.remove_slot(idx);
        }
    }
}
```

`cargo test`로 10만 회 랜덤 연산 프로퍼티 테스트를 돌려 메모리 누수와 오삭제가 0건임을 확인했다.$md$,
    'solved',
    '2025-05-03 20:15:00+09',
    '2025-05-05 17:00:00+09'
),
(
    (SELECT id FROM challenges WHERE title = 'O(1) LRU 캐시와 TTL 만료 구현'),
    (SELECT id FROM members WHERE handle = 'woojin'),
    'TypeScript Map 삽입 순서를 활용한 LRU 구현 및 벤치마크 중',
    $md$## 시도

JavaScript/TypeScript의 `Map`은 삽입 순서를 보장하고 `delete` 후 `set`하면 맨 뒤로 이동하므로 `O(1)` LRU를 아주 짧게 구현할 수 있다. 1기 한지훈(`jihoon`) 선배 로그에서 지적한 지연 만료(lazy expiration)의 메모리 잔류 문제까지 해결해 보고 싶어 TypeScript로 실험 중이다.

## 막힌 곳

키 10만 개에 짧은 TTL(1초)을 주고 한 번도 `get`하지 않는 부하 시나리오를 돌렸더니, `Map` 안에 만료된 엔트리가 그대로 쌓여 힙 사용량이 180MB까지 치솟고 GC 정지 시간이 눈에 띄게 길어졌다.

그렇다고 `setInterval`로 매초 전체 `Map`을 순회하면 키가 많을 때 이벤트 루프가 블로킹된다.

```typescript
// Redis active expire에서 아이디어를 얻은 샘플링 정리 초안
purgeSample(now: number, sampleSize = 20): number {
  let removed = 0;
  for (const [key, entry] of this.store) {
    if (sampleSize-- <= 0) break;
    if (entry.expiresAt <= now) {
      this.store.delete(key);
      removed++;
    }
  }
  return removed;
}
```

## 다음 계획

현재 `Map` 앞쪽(가장 오래된 항목)만 샘플링하면 짧은 TTL을 가진 최근 키가 뒤쪽에 쌓이는 편향이 있다. 만료 비율이 25%를 넘을 때만 반복 샘플링하는 루프와 버킷 기반 타이밍 휠 중 어느 쪽이 p99 지연 시간에 유리한지 벤치마크를 비교할 예정이다.$md$,
    'doing',
    '2026-10-14 21:20:00+09',
    '2026-11-22 19:05:00+09'
),

-- [C4] 안전한 Markdown 렌더러와 XSS 방어 (2기 -> 3기 -> 4기)
(
    (SELECT id FROM challenges WHERE title = '안전한 Markdown 렌더러와 XSS 방어'),
    (SELECT id FROM members WHERE handle = 'dohyun'),
    'HTML 이스케이프는 넣었는데 링크 URL 스킴 우회에서 막힘',
    $md$## 시도

`.log` 포털에 실제로 쓸 수 있는 경량 Markdown 렌더러를 JavaScript로 작성했다. 입력 문자열 전체에 먼저 `<`, `>`, `&`, `"`, `'`를 HTML 엔티티로 치환한 뒤, 정규표현식으로 제목·목록·링크를 HTML 태그로 바꾸는 파이프라인을 잡았다.

`<script>alert(1)</script>`나 `<img src=x onerror=alert(1)>` 같은 기본 태그 삽입 공격은 첫 단계 이스케이프 덕분에 모두 무력화됐다.

## 막힌 곳

OWASP XSS Filter Evasion 치트시트로 테스트하던 중 링크 변환에서 보안 구멍이 뚫렸다. 단순히 `/^javascript:/i`만 금지했더니 아래 같은 우회 입력이 그대로 `<a href="...">`에 들어가 버렸다.

```javascript
// 실패한 블랙리스트 검사
const payload1 = "[클릭](java\tscript:alert(1))";
const payload2 = "[클릭](java&#x09;script:alert(1))";
const payload3 = "[클릭](DATA:text/html,<script>alert(1)</script>)";
```

게다가 `[설명 [내부]](https://example.com/a(b))`처럼 링크 텍스트나 URL 안에 괄호가 한 쌍 더 들어 있으면 정규표현식 `\[([^\]]+)\]\(([^)]+)\)`이 엉뚱한 위치에서 끊겨 버렸다.

## 다음 계획

블랙리스트 방식은 변형 공격을 다 막을 수 없으니 `http:`, `https:`, `mailto:`만 허용하는 화이트리스트로 바꿔야 할 것 같다. 다만 HTML 이스케이프를 먼저 해 버리면 `&#x09;`나 `&amp;`가 섞인 URL을 `new URL()`에 넣기 까다로워서, 이스케이프 시점과 토크나이저 구조를 어떻게 잡아야 할지 막혀 있다.$md$,
    'stuck',
    '2024-04-12 22:30:00+09',
    '2024-04-13 15:20:00+09'
),
(
    (SELECT id FROM challenges WHERE title = '안전한 Markdown 렌더러와 XSS 방어'),
    (SELECT id FROM members WHERE handle = 'subin'),
    '2기 선배의 XSS 우회 케이스를 테스트로 옮기고 프로토콜 화이트리스트로 해결',
    $md$## 시도

2기 정도현(`dohyun`) 선배가 `stuck`으로 남겨 둔 로그의 우회 페이로드 3종(`java\tscript:`, `java&#x09;script:`, `DATA:text/html`)을 그대로 `node:test` 실패 테스트로 먼저 등록하고 시작했다. 선배가 고민했던 "이스케이프를 언제 하느냐" 문제는 원문을 먼저 블록·인라인 토큰으로 나눈 뒤 최종 HTML 직렬화 단계에서 속성값과 텍스트를 각각 이스케이프하는 방식으로 풀었다.

## 막힌 곳

링크 보안 테스트는 금방 통과했는데, 이번에는 펜스 코드 블록(```` ``` ````) 안에 적어 둔 `const a = 2 * 3 * 4;`나 `foo_bar_baz`가 인라인 강조 변환기에 걸려 `<em>` 태그로 망가지는 문제가 생겼다.

줄 단위 정규표현식으로 코드 블록과 일반 문단을 한 번에 처리하려다 보니 상태 추적이 꼬였던 것이다.

## 해결

1단계에서 펜스 코드 블록·제목·목록·문단을 블록 토큰 배열로 분리하고, 코드 블록은 원문만 이스케이프한 채 인라인 파서를 건너뛰도록 수정했다. URL 검증은 제어 문자와 공백을 제거한 뒤 `new URL()`로 프로토콜 화이트리스트만 통과시킨다.

```javascript
function sanitizeUrl(raw) {
  const cleaned = raw.replace(/[\u0000-\u001F\u007F\s]+/g, "");
  if (cleaned.startsWith("/") || cleaned.startsWith("#")) return cleaned;
  try {
    const parsed = new URL(cleaned);
    if (["http:", "https:", "mailto:"].includes(parsed.protocol)) {
      return parsed.href;
    }
  } catch {
    return "#";
  }
  return "#";
}
```

정도현 선배 로그의 우회 페이로드를 포함해 총 18개 XSS·렌더링 테스트를 모두 통과시켰다.$md$,
    'solved',
    '2025-03-29 19:40:00+09',
    '2025-03-31 11:10:00+09'
),
(
    (SELECT id FROM challenges WHERE title = '안전한 Markdown 렌더러와 XSS 방어'),
    (SELECT id FROM members WHERE handle = 'dabin'),
    '정규표현식 ReDoS 방어를 위한 선형 인라인 스캐너 리팩터링 중',
    $md$## 시도

3기 윤수빈(`subin`) 선배의 2단계(블록 토큰화 → 인라인 변환) 아키텍처와 `sanitizeUrl` 화이트리스트를 참고해 TypeScript로 렌더러를 구현했다. 기본 XSS 방어와 코드 블록 예외 처리는 문제없이 통과했다.

## 막힌 곳

챌린지 마지막 힌트를 보고 퍼징 테스트를 돌리다가 치명적인 문제를 발견했다. `"**a".repeat(300)`이나 `"[".repeat(500) + "x"`처럼 닫히지 않은 강조/링크 기호를 길게 넣었더니 인라인 정규표현식에서 재앙적 역추적(ReDoS)이 발생해 단일 요청 렌더링에 4.2초가 걸렸다.

```typescript
// 문제가 된 정규표현식: 닫는 기호가 없을 때 O(2^N) 역추적 발생
// const LINK_RE = /\[(.+?)\]\((.+?)\)/g;

// 선형 스캐너로 교체 중 (문자별 1회 순회, O(N) 보장)
function scanInline(text: string): string {
  let out = "";
  let i = 0;
  while (i < text.length) {
    if (text[i] === "`") {
      const end = text.indexOf("`", i + 1);
      if (end !== -1) {
        out += `<code>${escapeHtml(text.slice(i + 1, end))}</code>`;
        i = end + 1;
        continue;
      }
    }
    out += escapeHtml(text[i++]);
  }
  return out;
}
```

## 다음 계획

인라인 코드와 굵은 글씨(`**...**`)는 `O(N)` 선형 스캐너로 교체해 5만 글자 악성 입력도 3ms 안에 끝나도록 고쳤다. 이제 괄호가 중첩된 링크 URL(`[문서](https://en.wikipedia.org/wiki/Markdown_(markup))`)의 괄호 균형 매칭을 스캐너에 통합하고 벤치마크를 정리할 계획이다.$md$,
    'doing',
    '2026-11-08 20:50:00+09',
    '2026-12-01 13:00:00+09'
),

-- [C5] 기수별 주간 활동 리텐션 SQL 분석 (2기 -> 3기 -> 4기)
(
    (SELECT id FROM challenges WHERE title = '기수별 주간 활동 리텐션 SQL 분석'),
    (SELECT id FROM members WHERE handle = 'yujin'),
    'generate_series와 DATE_TRUNC로 코호트 리텐션 쿼리 작성',
    $md$## 시도

2기 데이터 챌린지로 PostgreSQL 단일 쿼리 리텐션 분석에 도전했다. 먼저 CTE 2개로 각 회원의 첫 로그 작성 주(`first_week`)와 모든 로그의 주(`activity_week`)를 구한 뒤 두 날짜 차이를 7로 나눠 `week_offset`을 뽑는 구조로 작성했다.

## 막힌 곳

초기 결과를 검증하다 보니 두 가지 오류가 눈에 띄었다. 첫째, 시험 기간이 겹쳐 아무도 로그를 안 쓴 4주차 행이 결과 테이블에서 아예 사라져 버렸다. 둘째, `COUNT(*)`로 집계했더니 열정적인 회원 한 명이 한 주에 로그 4개를 쓴 경우 잔존율이 `133.3%`로 100%를 넘겨 버렸다.

## 해결

기수 목록과 `generate_series(0, 8)`을 `CROSS JOIN`해 빈 주차까지 뼈대를 만든 뒤 `LEFT JOIN`으로 활동 집계를 붙였고, 회원 집계는 `COUNT(DISTINCT author_id)`로 고쳤다.

```sql
WITH first_log AS (
    SELECT m.cohort, l.author_id, date_trunc('week', MIN(l.created_at)) AS first_week
    FROM logs l
    JOIN members m ON m.id = l.author_id
    GROUP BY m.cohort, l.author_id
),
activity AS (
    SELECT
        f.cohort,
        (EXTRACT(EPOCH FROM (date_trunc('week', l.created_at) - f.first_week)) / 604800)::INT AS week_offset,
        COUNT(DISTINCT l.author_id) AS active_members
    FROM first_log f
    JOIN logs l ON l.author_id = f.author_id
    GROUP BY f.cohort, week_offset
)
SELECT
    c.cohort,
    w.week_offset,
    COALESCE(a.active_members, 0) AS active_members,
    ROUND(100.0 * COALESCE(a.active_members, 0) / NULLIF(c.base_members, 0), 1) AS retention_pct
FROM (SELECT cohort, COUNT(*) AS base_members FROM first_log GROUP BY cohort) c
CROSS JOIN generate_series(0, 8) AS w(week_offset)
LEFT JOIN activity a ON a.cohort = c.cohort AND a.week_offset = w.week_offset
ORDER BY c.cohort, w.week_offset;
```

활동이 0건인 주차도 깔끔하게 `0`명(`0.0%`)으로 출력되고, 모든 기수의 `0주차`가 정확히 `100.0%`로 맞춰졌다.$md$,
    'solved',
    '2024-06-22 18:30:00+09',
    '2024-06-23 12:00:00+09'
),
(
    (SELECT id FROM challenges WHERE title = '기수별 주간 활동 리텐션 SQL 분석'),
    (SELECT id FROM members WHERE handle = 'haeun'),
    '타임존 경계 버그 수정 및 윈도우 함수로 전주 대비 증감률 추가',
    $md$## 시도

2기 최유진(`yujin`) 선배가 정리한 `generate_series` + `LEFT JOIN` 쿼리를 기반으로, 3기 세션 발표용 대시보드에 넣을 리텐션 쿼리를 확장했다. 추가로 각 주차마다 직전 주 대비 유지 회원 증감(`delta_from_prev_week`)도 윈도우 함수 `LAG()`로 함께 계산해 보기로 했다.

## 막힌 곳

로컬 macOS(KST)에서 돌린 결과와 CI 컨테이너(UTC)에서 돌린 결과의 1주차 숫자가 1명씩 다르게 나왔다. 확인해 보니 일요일 밤 `2025-03-30 23:30:00+09`에 작성된 로그가 UTC 세션에서는 월요일 `14:30`이 아니라 여전히 일요일 `14:30`이었고, 반대로 월요일 새벽 `2025-03-31 01:15:00+09` 로그는 UTC에서 일요일 `16:15`로 밀려 이전 주차로 묶이고 있었다.

`date_trunc('week', timestamptz)`가 현재 DB 세션의 `TimeZone` 설정에 의존한다는 점을 놓쳤던 것이다.

## 해결

`date_trunc('week', l.created_at AT TIME ZONE 'Asia/Seoul')`로 한국 표준시 벽시계 기준 월요일 00:00으로 통일하고, `LAG()` 윈도우 함수를 붙여 주간 이탈 폭까지 한 번에 조회하도록 완성했다.

```sql
WITH weekly AS (
    SELECT
        m.cohort,
        l.author_id,
        date_trunc('week', l.created_at AT TIME ZONE 'Asia/Seoul') AS kst_week
    FROM logs l
    JOIN members m ON m.id = l.author_id
),
base AS (
    SELECT cohort, author_id, MIN(kst_week) AS first_week
    FROM weekly
    GROUP BY cohort, author_id
),
agg AS (
    SELECT
        b.cohort,
        ((w.kst_week::DATE - b.first_week::DATE) / 7) AS week_offset,
        COUNT(DISTINCT w.author_id) AS active_members
    FROM base b
    JOIN weekly w ON w.author_id = b.author_id
    GROUP BY b.cohort, week_offset
)
SELECT
    cohort,
    week_offset,
    active_members,
    active_members - LAG(active_members) OVER (PARTITION BY cohort ORDER BY week_offset) AS week_delta
FROM agg
WHERE week_offset BETWEEN 0 AND 8
ORDER BY cohort, week_offset;
```

세션 타임존을 `SET TIME ZONE 'UTC'`와 `'Asia/Seoul'`로 번갈아 바꾸며 실행해도 100% 동일한 결과가 나오는 것을 확인했다.$md$,
    'solved',
    '2025-06-14 21:00:00+09',
    '2025-06-15 14:40:00+09'
),
(
    (SELECT id FROM challenges WHERE title = '기수별 주간 활동 리텐션 SQL 분석'),
    (SELECT id FROM members WHERE handle = 'yena'),
    'EXPLAIN ANALYZE로 50만 행 리텐션 쿼리 실행 계획 최적화 중',
    $md$## 시도

3기 이하은(`haeun`) 선배의 KST `AT TIME ZONE` 쿼리를 기반으로 정확도 검증은 끝냈다. 이번 4기 결산 발표 주제로 "실제 데이터가 50만 건으로 커졌을 때 이 쿼리가 얼마나 버티는지"를 다뤄 보려고 로컬 PostgreSQL에 더미 로그 50만 행을 넣고 `EXPLAIN (ANALYZE, BUFFERS)`를 돌렸다.

## 막힌 곳

기본 인덱스(`logs_created_idx`)가 있는데도 전체 실행 시간이 `1.42초`나 걸렸다. 실행 계획을 뜯어보니 `logs`와 `first_log`를 `author_id`로 조인할 때 `logs` 테이블을 통째로 `Seq Scan`하고 있었고, 기간 조건을 걸더라도 `created_at AT TIME ZONE 'Asia/Seoul'` 표현식 때문에 기존 `created_at` B-Tree 인덱스를 타지 못했다.

```sql
-- 인덱스를 못 타고 Seq Scan이 발생하는 조건
-- WHERE date_trunc('week', created_at AT TIME ZONE 'Asia/Seoul') >= TIMESTAMP '2026-03-02 00:00:00';

-- 개선 실험: 원본 TIMESTAMPTZ 범위 조건 + (author_id, created_at) 복합 인덱스
CREATE INDEX logs_author_created_idx ON logs (author_id, created_at);

EXPLAIN (ANALYZE, BUFFERS)
SELECT author_id, MIN(created_at)
FROM logs
WHERE created_at >= TIMESTAMPTZ '2026-03-02 00:00:00+09'
GROUP BY author_id;
```

## 다음 계획

`(author_id, created_at)` 복합 인덱스를 추가하고 범위 조건을 `TIMESTAMPTZ` 리터럴로 고치니 `Index Only Scan`으로 바뀌며 응답 시간이 `180ms`까지 떨어졌다. 다만 전체 기간 집계와 최근 12주 집계에서 `HashAggregate` 메모리(`work_mem`) spill이 발생하는 구간이 남아 있어, `Materialized View` 갱신 비용까지 비교해 보고 `solved`로 마감할 계획이다.$md$,
    'doing',
    '2026-11-12 20:10:00+09',
    '2026-11-29 22:15:00+09'
),

-- [C6] 환승 패널티가 있는 캠퍼스 셔틀 최단 경로 (2기 -> 3기 -> 4기)
(
    (SELECT id FROM challenges WHERE title = '환승 패널티가 있는 캠퍼스 셔틀 최단 경로'),
    (SELECT id FROM members WHERE handle = 'minjun'),
    '정점을 (정류장, 노선) 상태로 확장한 다익스트라 풀이',
    $md$## 시도

출제 후 Python `heapq`로 기준 풀이를 작성했다. 처음에는 평범한 다익스트라처럼 `dist[stop]` 배열만 두고, 큐에 `(cost, stop, prev_line)`을 실어 보내면 환승 패널티를 처리할 수 있을 거라 생각했다.

## 막힌 곳

작은 반례를 만들자마자 바로 틀렸다. 정류장 `2`에 `L1` 노선으로 `5분` 만에 도착해 `dist[2] = 5`로 확정해 버리면, `L2` 노선으로 `6분` 만에 도착하지만 다음 정류장에서 환승 패널티(5분) 없이 직진할 수 있는 경로가 `dist[2]` 비교에서 잘려 나가 버렸다.

즉 "어느 노선을 타고 이 정류장에 서 있는지"가 미래 비용을 결정하므로 정점 상태에 `line`이 반드시 포함되어야 했다.

## 해결

거리 테이블을 `dist[(stop, line)]`으로 확장하고, 동률 시 환승 횟수가 적은 경로를 고르도록 힙 키를 `(total_time, transfers, stop, line)` 튜플로 설계했다. 출발 정류장에서는 `line = None` 상태로 시작해 첫 탑승 때만 패널티 `0`을 적용했다.

```python
import heapq

def shortest_shuttle(graph, start, target, penalty):
    pq = [(0, 0, start, None)]
    best = {(start, None): (0, 0)}
    parent = {}
    while pq:
        cost, tr, u, prev_line = heapq.heappop(pq)
        if (cost, tr) > best.get((u, prev_line), (10**18, 10**18)):
            continue
        if u == target:
            return cost, tr, parent, (u, prev_line)
        for v, line, w in graph[u]:
            extra = penalty if (prev_line is not None and prev_line != line) else 0
            cand = (cost + w + extra, tr + (1 if extra else 0))
            if cand < best.get((v, line), (10**18, 10**18)):
                best[(v, line)] = cand
                parent[(v, line)] = (u, prev_line)
                heapq.heappush(pq, (*cand, v, line))
    return None
```

경로 복원과 환승 동률 타이브레이킹 테스트 8건을 모두 통과시켰다.$md$,
    'solved',
    '2024-10-20 22:45:00+09',
    '2024-10-21 19:10:00+09'
),
(
    (SELECT id FROM challenges WHERE title = '환승 패널티가 있는 캠퍼스 셔틀 최단 경로'),
    (SELECT id FROM members WHERE handle = 'taeyang'),
    'C++ 상태 확장 다익스트라 구현 및 배차 시간표 확장 작업 중',
    $md$## 시도

2기 김민준(`minjun`) 선배 로그에서 `(stop, line)` 상태 확장과 `(시간, 환승 횟수)` 튜플 비교 아이디어를 참고해 C++로 기본 문제를 구현했다. 기본 환승 패널티 테스트셋은 전부 통과했고, 이어서 챌린지 힌트에 적힌 보너스 과제인 "정류장별 셔틀 배차 시간표 대기 시간" 버전을 붙이고 있다.

## 막힌 곳

기본 버전 구현 중에는 출발 정류장의 가상 노선 ID를 `0`으로 두었다가 `prev_line != next_line` 조건에 걸려 첫 승차에도 환승 패널티가 붙는 실수를 한 번 겪었다. 이건 `prev_line != 0` 분기로 금방 잡았다.

현재는 배차 시간표 확장에서 막혀 있다. 도착 시각 `t`에 다음 셔틀을 `std::lower_bound`로 찾는데, 자정(`1440분`)을 넘겨 다음 날 첫차로 넘어가는 경우의 모듈로 계산에서 무한 루프가 한 번 발생했다.

```cpp
// 자정 이후 첫차 대기 시간 계산 보정
int next_departure(const std::vector<int>& timetable, int arrive_min) {
    int day_min = arrive_min % 1440;
    auto it = std::lower_bound(timetable.begin(), timetable.end(), day_min);
    if (it != timetable.end()) {
        return arrive_min + (*it - day_min);
    }
    // 오늘 막차가 끊겼으면 다음 날 첫차까지 대기
    return arrive_min + (1440 - day_min) + timetable.front();
}
```

## 다음 계획

자정 롤오버 계산은 위 함수로 고쳤고, 이제 환승 이동 시간(`penalty`)을 먼저 더한 뒤 `next_departure`를 호출하는 순서가 실제 시간표에서 FIFO 단조성을 만족하는지 반례를 검증 중이다. 스트레스 테스트까지 통과하면 `solved`로 바꿀 예정이다.$md$,
    'doing',
    '2025-08-19 19:20:00+09',
    '2026-11-10 10:30:00+09'
),
(
    (SELECT id FROM challenges WHERE title = '환승 패널티가 있는 캠퍼스 셔틀 최단 경로'),
    (SELECT id FROM members WHERE handle = 'woojin'),
    '1만 정류장 스트레스 테스트에서 Python 시간 초과(TLE)로 막힘',
    $md$## 시도

2기 김민준(`minjun`) 선배의 상태 확장 접근을 따라 Python으로 구현했고, 작은 입력에서는 정답을 확인했다. 이후 자체적으로 정류장 10,000개, 노선 40개, 간선 120,000개 규모의 대형 테스트를 만들어 실행 시간을 재 보았다.

## 막힌 곳

대형 테스트에서 실행 시간이 `14초`를 넘기며 시간 초과(TLE)에 걸렸다. 프로파일러(`cProfile`)로 찍어 보니 같은 정류장에 여러 노선이 교차할 때 모든 `(u, line1) -> (u, line2)` 환승 간선을 그래프에 미리 펼쳐 넣었더니 간선 수가 `O(N * L^2)`로 폭발해 버린 것이 화근이었다.

```python
# 문제 코드: 정류장마다 모든 노선 쌍(L * L)을 미리 연결해 간선 폭발
for stop, lines in lines_at_stop.items():
    for l1 in lines:
        for l2 in lines:
            if l1 != l2:
                adj[(stop, l1)].append(((stop, l2), penalty))
```

정류장 하나에 20개 노선이 서면 환승 간선만 380개가 생기고, 힙에 중복 상태가 수십만 개 쌓이면서 Python 딕셔너리 해싱 비용이 감당 안 될 정도로 불어났다.

## 다음 계획

정류장마다 노선 쌍을 전부 잇는 대신, 정류장 중앙에 가상 "환승 허브 노드" `(stop, HUB)`를 하나 두고 각 노선에서 허브로 나가는 비용을 `penalty`, 허브에서 각 노선으로 타는 비용을 `0`으로 모델링하면 간선이 `O(L)`로 줄어든다는 힌트를 얻었다. 이 구조에서 첫 승차 패널티 0 조건과 환승 횟수 타이브레이킹을 어떻게 유지할지 정리하지 못해 일단 `stuck`으로 남긴다.$md$,
    'stuck',
    '2026-10-28 23:10:00+09',
    '2026-11-04 21:00:00+09'
),

-- [C7] 대용량 출석 CSV 정제 파이프라인 (3기 -> 4기)
(
    (SELECT id FROM challenges WHERE title = '대용량 출석 CSV 정제 파이프라인'),
    (SELECT id FROM members WHERE handle = 'haeun'),
    'Python csv.DictReader 스트리밍으로 메모리 50MB 이내 정제',
    $md$## 시도

3기 입문 데이터 챌린지의 기준 구현을 Python으로 작성했다. 처음에는 익숙한 `pandas.read_csv()`로 50만 행 테스트 CSV를 읽어 보았는데, 문자열 컬럼이 많아 메모리가 순식간에 `240MB`를 넘겨 64MB 제한을 위반했다.

그래서 외부 패키지 없이 표준 `csv.DictReader`와 `csv.DictWriter`로 한 줄씩 흘려보내는 스트리밍 구조로 방향을 바꿨다.

## 막힌 곳

중간에 빠르게 짜 보려고 `line.split(",")`을 잠깐 썼더니 `"발표 준비 완료, 슬라이드 제출"`처럼 메모 안에 쉼표가 들어간 행에서 컬럼 개수가 5개로 밀려 전부 오류 처리되었다. `csv.DictReader`로 바꾼 뒤에는 또 `(date, handle)` 중복 제거를 위해 전체 레코드를 메모리에 들고 있으면 결국 64MB를 초과할 수 있다는 점이 걸렸다.

## 해결

날짜 정규화 함수로 `YYYY.M.D`, `YYYY/M/D`, `YYYY-M-D`를 모두 `YYYY-MM-DD`로 맞춘 뒤, 중복 제거용으로는 최신 유효 행의 줄 번호만 저장하는 1차 패스와 출력만 담당하는 2차 스트리밍 패스로 나누어 피크 메모리를 `34MB`로 낮췄다.

```python
import csv
import re
from datetime import date

DATE_RE = re.compile(r"^(\d{4})[./-](\d{1,2})[./-](\d{1,2})$")

def normalize_date(raw: str) -> str | None:
    m = DATE_RE.match(raw.strip())
    if not m:
        return None
    try:
        return date(int(m.group(1)), int(m.group(2)), int(m.group(3))).isoformat()
    except ValueError:
        return None
```

`2025-02-30` 같은 존재하지 않는 날짜와 빈 `handle` 행은 사유 코드와 함께 `rejected.csv`로 분리 저장하도록 마무리했다.$md$,
    'solved',
    '2025-04-16 20:00:00+09',
    '2025-04-17 09:50:00+09'
),
(
    (SELECT id FROM challenges WHERE title = '대용량 출석 CSV 정제 파이프라인'),
    (SELECT id FROM members WHERE handle = 'sihyun'),
    'Go encoding/csv와 2-pass 스트리밍으로 100만 행 2초대 정제',
    $md$## 시도

3기 이하은(`haeun`) 선배 로그에서 `split(",")`의 쉼표 함정과 2-pass 스트리밍 중복 제거 아이디어를 보고, 4기에서는 Go `encoding/csv` + `bufio.Writer`로 속도와 메모리를 더 줄여 보기로 했다.

100만 행(약 95MB) 더미 출석 CSV를 생성해 벤치마크 환경을 먼저 세팅했다.

## 막힌 곳

엑셀에서 내보낸 실제 동아리 시트 일부를 섞어 테스트했더니 `encoding/csv`가 `bare " in non-quoted-field` 에러를 내며 멈췄다. 메모 컬럼 중간에 이스케이프되지 않은 큰따옴표(`"`)가 섞여 있었고, 마지막 줄이 공백만 있는 빈 줄일 때 `wrong number of fields`로 실패했다.

## 해결

`csv.Reader`에 `FieldsPerRecord = -1`과 `LazyQuotes = true`를 설정해 파서가 즉시 죽지 않게 만든 뒤, 컬럼 수가 정확히 4개가 아니거나 날짜·핸들이 비어 있는 행은 명시적으로 `rejected.csv`로 보내도록 분기했다.

```go
reader := csv.NewReader(bufio.NewReaderSize(inFile, 256*1024))
reader.FieldsPerRecord = -1
reader.LazyQuotes = true

for lineNo := 2; ; lineNo++ {
	rec, err := reader.Read()
	if err == io.EOF {
		break
	}
	if err != nil || len(rec) != 4 {
		writeRejected(rejWriter, lineNo, "invalid_column_count")
		continue
	}
	// 날짜 정규화 및 handle trim 처리
}
```

출력 버퍼를 `256KB`로 키우자 100만 행 전체 2-pass 처리가 `2.3초`, 최대 힙 사용량 `29MB`로 끝났다.$md$,
    'solved',
    '2026-03-28 17:40:00+09',
    '2026-03-29 14:25:00+09'
),

-- [C8] Append-Only 로그 기반 미니 KV 스토어 (3기 -> 1기 -> 4기)
(
    (SELECT id FROM challenges WHERE title = 'Append-Only 로그 기반 미니 KV 스토어'),
    (SELECT id FROM members WHERE handle = 'taeyang'),
    'WAL 복구까지 구현했는데 Compaction 중 쓰기 유실에서 막힘',
    $md$## 시도

Go로 Bitcask 구조의 미니 KV 스토어를 구현했다. CRC32 헤더가 붙은 바이너리 프레임을 파일 끝에 순차 추가하고, 메모리에 `map[string]entryPos` 인덱스를 유지하는 기본 `PUT`/`GET`/`DELETE`와 재시작 복구까지는 순조롭게 완성했다.

## 막힌 곳

파일이 계속 커지는 문제를 해결하려고 백그라운드 고루틴에서 Compaction을 돌리자 심각한 데이터 유실 버그가 터졌다. 단일 데이터 파일 `data.log`를 읽어 `data.log.compact`를 만드는 도중에 메인 스레드가 새 `PUT("k", "v2")`를 원본 파일에 썼는데, Compaction이 끝나며 `os.Rename("data.log.compact", "data.log")`로 덮어쓰는 순간 `v2`가 감쪽같이 사라졌다.

```go
// 잘못된 단일 파일 Compaction: rename 사이에 들어온 쓰기가 모두 증발한다
func (db *Store) compactUnsafe() error {
	// 1. data.log를 읽어 살아있는 키만 data.log.compact에 복사 (수 초 소요)
	// 2. 이 사이에 들어온 PUT/DELETE는 기존 data.log에만 기록됨
	// 3. rename으로 덮어쓰는 순간 신규 쓰기 전부 유실!
	return os.Rename(db.path+".compact", db.path)
}
```

전체 스토어에 쓰기 락(`sync.Mutex`)을 걸고 Compaction이 끝날 때까지 기다리게 하면 유실은 막히지만, Compaction 중 수 초 동안 모든 `PUT`이 멈춰 버린다.

## 다음 계획

파일을 하나만 쓰면 락 없이 동시 Compaction이 불가능해 보인다. 세그먼트 파일 여러 개로 쪼개서 닫힌 파일만 합쳐야 할 것 같은데, 이때 Tombstone 삭제 마커를 언제 지워도 안전한지 기준이 헷갈려 `stuck`으로 남기고 선배들 의견을 구한다.$md$,
    'stuck',
    '2025-10-08 23:30:00+09',
    '2025-10-12 16:00:00+09'
),
(
    (SELECT id FROM challenges WHERE title = 'Append-Only 로그 기반 미니 KV 스토어'),
    (SELECT id FROM members WHERE handle = 'jihoon'),
    '세그먼트 로테이션으로 Compaction 동시성 문제 해결 (3기 후배 로그 참고)',
    $md$## 시도

3기 강태양(`taeyang`) 후배가 Compaction 중 쓰기 유실로 `stuck`에 남긴 로그를 보고, 졸업생 자격으로 3기 챌린지에 직접 참여해 보았다. 핵심 해법은 후배가 마지막에 짚은 대로 **불변(immutable) 세그먼트 로테이션**이다.

쓰기가 일어나는 활성 파일(`active segment`)이 `4MB`를 넘거나 Compaction을 시작할 때 즉시 번호를 올려 새 활성 파일로 전환한다. Compaction 워커는 오직 닫힌(sealed) 구 세그먼트들만 읽어 새 병합 세그먼트를 만들므로 활성 파일 쓰기와 절대 충돌하지 않는다.

## 막힌 곳

세그먼트 로테이션으로 쓰기 유실은 깔끔하게 사라졌지만, 크래시 복구 테스트 중 `SIGKILL`을 무작위 시점에 날렸더니 파일 끝에 절반만 쓰인 레코드(torn write)가 남아 재시작이 실패했다. 또한 세그먼트 교체 시 인메모리 인덱스에서 **이미 활성 파일에 더 최신 오프셋으로 덮어쓰인 키**를 병합 워커가 옛날 오프셋으로 되돌려 버리는 레이스 컨디션도 발견했다.

## 해결

인덱스 갱신 시 현재 맵에 등록된 `(fileID, offset)`이 병합 대상 구 세그먼트의 위치와 정확히 일치할 때만 새 병합 파일 위치로 교체(CAS 방식)하도록 수정했다. Tombstone은 구 세그먼트 전체를 병합할 때 최종 출력에서 안전하게 버릴 수 있다.

```go
// 인덱스 교체 시 더 최신 세그먼트의 쓰기를 덮어쓰지 않도록 현재 위치 검증
db.mu.Lock()
for key, mergedPos := range mergedIndex {
	cur, exists := db.keydir[key]
	if exists && cur.fileID == mergedPos.origFileID && cur.offset == mergedPos.origOffset {
		db.keydir[key] = mergedPos.newPos
	}
}
db.mu.Unlock()
```

재시작 시 파일 끝에서 CRC32 불일치나 `io.ErrUnexpectedEOF`가 나오면 해당 레코드 시작 오프셋으로 `file.Truncate`하도록 처리해 50회 반복 `SIGKILL` 테스트를 통과했다.$md$,
    'solved',
    '2025-11-02 18:15:00+09',
    '2025-11-04 22:00:00+09'
),
(
    (SELECT id FROM challenges WHERE title = 'Append-Only 로그 기반 미니 KV 스토어'),
    (SELECT id FROM members WHERE handle = 'sihyun'),
    '1기·3기 선배 로그 기반으로 fsync 배치와 .hint 파일 구현 중',
    $md$## 시도

3기 강태양(`taeyang`) 선배의 쓰기 유실 시행착오와 1기 한지훈(`jihoon`) 선배의 세그먼트 로테이션 + CAS 인덱스 교체 풀이를 먼저 정독한 뒤 Go로 확장 구현에 도전하고 있다. 기본 `PUT`/`GET`/`DELETE`, 세그먼트 로테이션, 크래시 복구까지는 안정적으로 동작한다.

## 막힌 곳

실제 부하를 흉내 내 20만 개의 키(밸류 평균 2KB, 총 400MB)를 넣고 프로세스를 재시작했더니, 모든 데이터 세그먼트의 밸류까지 디스크에서 통째로 읽느라 부팅 복구에 `4.5초`가 걸렸다. 또한 `PUT`마다 매번 `file.Sync()`를 호출하니 초당 쓰기 처리량이 300 ops/sec 수준으로 급락했다.

```go
// 닫힌 세그먼트의 .hint 레코드 구조: 밸류를 빼고 메타데이터만 저장
type HintRecord struct {
	Timestamp uint32
	KeySize   uint32
	ValSize   uint32
	ValOffset int64
	Key       []byte
}
```

## 다음 계획

Compaction이 끝날 때 병합 세그먼트 옆에 밸류를 제외한 메타데이터 요약 파일(`00012.hint`)을 같이 생성해 두면 재시작 시 `.hint`만 스캔해 복구 시간을 `0.2초` 이내로 줄일 수 있다. `.hint` 파일 생성과 읽기 경로는 방금 붙였고, 이제 `10ms` 단위 그룹 커밋(`fdatasync` 배치)을 적용해 내구성과 처리량 트레이드오프를 측정할 계획이다.$md$,
    'doing',
    '2026-10-20 21:00:00+09',
    '2026-12-02 20:30:00+09'
),

-- [C9] 분산 환경 대응 토큰 버킷 Rate Limiter (3기 -> 4기 -> 4기)
(
    (SELECT id FROM challenges WHERE title = '분산 환경 대응 토큰 버킷 Rate Limiter'),
    (SELECT id FROM members WHERE handle = 'subin'),
    'Redis Lua 스크립트로 원자적 토큰 버킷 구현',
    $md$## 시도

4기 신규 웹 챌린지가 올라오자마자 Node.js 서버 2대와 로컬 Redis를 띄워 구현해 보았다. 처음에는 애플리케이션 코드에서 Redis `HMGET`으로 `tokens`와 `last_refill`을 읽고, JavaScript에서 충전량을 계산한 뒤 `HMSET`으로 다시 쓰는 방식으로 짰다.

## 막힌 곳

`capacity = 10`으로 두고 `autocannon`으로 동시 요청 20개를 한꺼번에 쏘았더니 10개가 아니라 14~16개씩 `200 OK`가 통과해 버렸다. 두 인스턴스가 동시에 같은 `tokens = 10`을 읽고 각자 `9`로 덮어쓰는 전형적인 TOCTOU 경쟁 상태(Race Condition)였다.

게다가 두 컨테이너의 시스템 시계가 미세하게 어긋나면 `now - last_refill`이 음수가 되는 코너 케이스도 신경 쓰였다.

## 해결

읽기·충전·차감·TTL 갱신을 하나의 Redis Lua 스크립트로 묶어 `EVALSHA`로 실행했고, 시각은 Redis 자체 `redis.call('TIME')`을 사용해 서버 간 시계 오차를 없앴다.

```lua
local key = KEYS[1]
local capacity = tonumber(ARGV[1])
local rate = tonumber(ARGV[2])
local now_t = redis.call('TIME')
local now_ms = tonumber(now_t[1]) * 1000 + math.floor(tonumber(now_t[2]) / 1000)

local data = redis.call('HMGET', key, 'tokens', 'ts')
local tokens = tonumber(data[1]) or capacity
local last_ts = tonumber(data[2]) or now_ms

local elapsed = math.max(0, now_ms - last_ts) / 1000.0
tokens = math.min(capacity, tokens + elapsed * rate)

local allowed = 0
if tokens >= 1 then
  tokens = tokens - 1
  allowed = 1
end

local ttl_ms = math.ceil((capacity / rate) * 1000 * 2)
redis.call('HMSET', key, 'tokens', tokens, 'ts', now_ms)
redis.call('PEXPIRE', key, ttl_ms)
return { allowed, math.floor(tokens) }
```

동시 20개 요청 테스트를 30번 반복해 단 한 번의 오차 없이 정확히 10개만 `200`, 나머지 10개가 `429`를 받는 것을 확인했다.$md$,
    'solved',
    '2026-04-28 21:15:00+09',
    '2026-04-30 15:40:00+09'
),
(
    (SELECT id FROM challenges WHERE title = '분산 환경 대응 토큰 버킷 Rate Limiter'),
    (SELECT id FROM members WHERE handle = 'sihyun'),
    '3기 선배의 Lua 스크립트에 Retry-After 헤더 정밀도와 키 만료 보강 중',
    $md$## 시도

3기 윤수빈(`subin`) 선배가 작성한 원자적 Lua 스크립트를 기반으로, `.log` 포털 API 게이트웨이에 바로 붙일 수 있는 Express/내장 HTTP 미들웨어 형태로 다듬고 있다.

## 막힌 곳

거부된 요청(`429 Too Many Requests`)에 `Retry-After` 초 값을 계산해 내려줄 때 부동소수점 반올림 버그가 튀어나왔다. 남은 토큰이 `0.999`이고 `refill_rate = 0.5/s`일 때 `Math.floor((1 - tokens) / rate)`를 썼더니 `Retry-After: 0`이 내려갔고, 클라이언트가 즉시 재시도해 또 `429`를 맞는 루프가 생겼다.

또한 `EVALSHA`를 쓸 때 Redis가 재시작되어 스크립트 캐시가 비어 있으면 `NOSCRIPT` 에러가 나는데, 이를 자동 복구하는 래퍼가 빠져 있었다.

```javascript
// Retry-After는 최소 1초 이상 올림(ceil) 처리하고 NOSCRIPT 시 EVAL로 자동 재등록
async function consumeToken(redis, key, capacity, refillRate) {
  try {
    return await redis.evalSha(SCRIPT_SHA, { keys: [key], arguments: [String(capacity), String(refillRate)] });
  } catch (err) {
    if (String(err.message).includes("NOSCRIPT")) {
      return await redis.eval(SCRIPT_SRC, { keys: [key], arguments: [String(capacity), String(refillRate)] });
    }
    throw err;
  }
}
```

## 다음 계획

Lua 스크립트 반환값에 `retry_after_ms`를 추가해 서버에서 `Math.max(1, Math.ceil(retryMs / 1000))`으로 헤더를 내려주도록 수정했다. 이제 경로별 차등 정책(로그인 API는 분당 5회, 조회 API는 분당 60회)과 Redis 연결 끊김 시 fail-open 옵션을 추가해 테스트할 예정이다.$md$,
    'doing',
    '2026-09-22 20:40:00+09',
    '2026-11-26 19:00:00+09'
),
(
    (SELECT id FROM challenges WHERE title = '분산 환경 대응 토큰 버킷 Rate Limiter'),
    (SELECT id FROM members WHERE handle = 'woojin'),
    'Redis 장애 시 로컬 메모리 폴백 전환 후 복구 동기화에서 막힘',
    $md$## 시도

기본 Redis Lua 토큰 버킷까지는 구현했는데, "만약 Redis가 30초간 다운되면 API 서버 전체가 500 에러를 뿜어야 하나?"가 궁금해 서킷 브레이커 기반 로컬 메모리 폴백을 붙여 보았다.

Redis 요청이 `100ms` 안에 응답하지 않으면 10초 동안 서킷을 열고 각 인스턴스의 로컬 인메모리 버킷으로 전환해 서비스를 유지하는 구조다.

## 막힌 곳

막상 장애 주입 테스트(`redis-cli DEBUG SLEEP 5`)를 돌려 보니 두 가지 설계 딜레마에 부딪혔다. 첫째, 서버가 3대일 때 로컬 폴백에서 각자 `capacity`를 그대로 허용하면 실질 한도가 3배로 뚫리고, `capacity / 3`으로 나누면 정상 트래픽이 불균등 분산될 때 엉뚱하게 `429`가 뜬다.

둘째, Redis가 복구된 직후 3대의 서버가 동시에 Half-Open 프로브를 보내고, 로컬에서 이미 소진한 토큰 정보가 Redis에는 전혀 반영되지 않아 복구 순간에 또 한 번 버스트가 허용된다.

```typescript
// 복구 직후 로컬 소비량과 Redis 상태가 불일치하는 구간
if (this.circuit.isOpen()) {
  // 인스턴스별 로컬 버킷으로 차감하지만 Redis에는 기록되지 않음
  return this.localFallback.consume(clientId);
}
// 서킷이 닫히는 순간 Redis 키는 이미 만료되어 full capacity로 초기화됨!
return this.redisBucket.consume(clientId);
```

## 다음 계획

분산 환경에서 Redis 장애 중 정확히 일치하는 전역 한도를 유지하려는 시도 자체가 CAP 정리상 무리인 것 같아 고민 중이다. 실무에서는 단순 fail-open(로그 경고만 남김)과 로컬 보수적 한도 중 무엇을 택하는지 다음 정기 세션에서 선배들에게 물어보기 위해 `stuck`으로 남겨 둔다.$md$,
    'stuck',
    '2026-11-15 22:50:00+09',
    '2026-11-28 17:15:00+09'
),

-- [C10] Timing Attack에 안전한 세션 인증과 CSRF 검증 (2기 -> 4기 -> 4기)
(
    (SELECT id FROM challenges WHERE title = 'Timing Attack에 안전한 세션 인증과 CSRF 검증'),
    (SELECT id FROM members WHERE handle = 'dohyun'),
    'scrypt 파라미터 튜닝과 상수 시간 비교, 세션 고정 공격 테스트 진행 중',
    $md$## 시도

4기 보안 챌린지가 `.log` 포털 2차 인증 설계와 직결된다는 공지를 보고 2기 졸업생이지만 먼저 구현해 보기로 했다. Node.js 내장 `node:crypto`의 `scrypt`와 `timingSafeEqual`만으로 외부 의존성 없는 인증 모듈을 만들고 있다.

## 막힌 곳

두 군데에서 예상치 못한 함정을 밟았다. 첫째, 존재하지 않는 아이디로 로그인할 때 DB 조회 직후 바로 `401`을 반환했더니, 존재하는 아이디(`scrypt` 약 65ms 소요)와 존재하지 않는 아이디(1ms 미만)의 응답 시간 차이로 계정 존재 여부가 그대로 노출되는 타이밍 사이드 채널이 생겼다.

둘째, CSRF 검증에서 공격자가 길이가 다른 임의 문자열을 `X-CSRF-Token`에 넣어 보내면 `crypto.timingSafeEqual(a, b)`가 `false`가 아니라 `RangeError: Input buffers must have the same byte length`를 던져 500 에러가 났다.

```javascript
import crypto from "node:crypto";

// 길이가 달라도 예외 없이 상수 시간 비교하기 위해 동일 키로 HMAC-SHA256 후 비교
export function safeEqual(a, b) {
  const key = crypto.randomBytes(32);
  const da = crypto.createHmac("sha256", key).update(String(a)).digest();
  const db = crypto.createHmac("sha256", key).update(String(b)).digest();
  return crypto.timingSafeEqual(da, db);
}
```

## 다음 계획

위 HMAC 래퍼로 길이 불일치 예외를 없앴고, 미존재 계정 로그인 시에도 미리 만들어 둔 더미 해시에 대해 `scrypt`를 1회 실행해 응답 시간을 맞췄다. 이제 `scrypt` 메모리 비용(`N=16384, r=8, p=1`) 동시 로그인 부하 테스트와 세션 고정(Session Fixation) 자동화 테스트를 보강해 마무리할 예정이다.$md$,
    'doing',
    '2026-10-02 21:00:00+09',
    '2026-11-30 16:40:00+09'
),
(
    (SELECT id FROM challenges WHERE title = 'Timing Attack에 안전한 세션 인증과 CSRF 검증'),
    (SELECT id FROM members WHERE handle = 'dabin'),
    '2기 선배의 HMAC 상수 시간 비교를 적용하고 세션 재생성 로직 검증 중',
    $md$## 시도

2기 정도현(`dohyun`) 선배 로그에서 본 `safeEqual` HMAC-SHA256 상수 시간 비교와 미존재 계정 더미 `scrypt` 실행 기법을 바로 채택해 TypeScript 인증 미들웨어를 짜고 있다.

로그인 성공 시 기존 `sid` 쿠키가 있더라도 서버 세션 저장소에서 기존 세션을 즉시 삭제하고 새 256비트 랜덤 `sid`와 새 `csrfToken`을 발급하도록 구현했다.

## 막힌 곳

세션 고정 공격 테스트를 작성하던 중 미묘한 버그를 발견했다. 로그인 전 공격자가 심어 둔 세션 ID `sid=attacker-known`을 쿠키에 실어 로그인을 요청하면 서버가 새 세션 `sid=fresh-id`를 발급해 주는데, 기존 세션 레코드를 삭제하는 코드가 `if (req.user)` 안에 들어 있어 비로그인 상태였던 공격자 세션이 살아남는 문제가 있었다.

```typescript
// 로그인 성공 직후: 인증 여부와 무관하게 기존 쿠키 sid를 무조건 폐기하고 재발급
async function rotateSession(req: IncomingMessage, res: ServerResponse, userId: number) {
  const oldSid = parseCookie(req.headers.cookie).sid;
  if (oldSid) {
    await sessionStore.delete(oldSid);
  }
  const newSid = crypto.randomBytes(32).toString("hex");
  const csrfToken = crypto.randomBytes(32).toString("hex");
  await sessionStore.create(newSid, { userId, csrfToken, expiresAt: Date.now() + 86_400_000 });
  res.setHeader("Set-Cookie", `sid=${newSid}; Path=/; HttpOnly; SameSite=Lax`);
  return csrfToken;
}
```

## 다음 계획

세션 회전 버그는 고쳤고, 현재는 `POST`/`PUT`/`DELETE`뿐 아니라 `PATCH` 요청까지 CSRF 검증 미들웨어가 빠짐없이 감싸는지 라우터 통합 테스트를 작성 중이다. 동시 탭에서 로그아웃 후 재로그인할 때 CSRF 토큰 갱신 흐름까지 확인하면 `solved`로 완료할 계획이다.$md$,
    'doing',
    '2026-11-05 21:30:00+09',
    '2026-12-03 18:20:00+09'
),
(
    (SELECT id FROM challenges WHERE title = 'Timing Attack에 안전한 세션 인증과 CSRF 검증'),
    (SELECT id FROM members WHERE handle = 'yena'),
    'SameSite=Lax 쿠키와 fetch API 요청 간 CSRF 검증 실패에서 막힘',
    $md$## 시도

2기 정도현(`dohyun`) 선배의 상수 시간 비교 유틸과 4기 오다빈(`dabin`)의 세션 회전 로직을 참고해 프론트엔드 `fetch` 연동까지 포함한 인증 흐름을 붙이고 있다. `curl`로 단독 API를 때릴 때는 로그인과 `POST /api/logs` 모두 정상 통과했다.

## 막힌 곳

그런데 브라우저 화면에서 로그인한 뒤 실제 폼으로 `POST /api/logs`를 보내면 매번 `403 Forbidden (invalid_csrf_token)`이 떨어진다. 개발자 도구 네트워크 탭을 열어 보니 원인이 두 가지 겹쳐 있었다.

첫째, `/auth/login` 응답의 `Set-Cookie` 헤더에 `Path=/`를 빼먹어 브라우저가 쿠키 경로를 `/auth`로 제한해 버렸고, 그 결과 `/api/logs` 요청에는 아예 `Cookie: sid=...`가 실리지 않았다. 이 부분은 `Path=/` 추가로 고쳤는데, 이번에는 프론트엔드가 로그인 직전 페이지에 박혀 있던 구 CSRF 토큰을 그대로 `X-CSRF-Token`으로 보내고 있었다.

```javascript
// 로그인 응답으로 새 csrfToken을 받지만 전역 상태 갱신이 누락된 상태
const res = await fetch("/api/logs", {
  method: "POST",
  credentials: "same-origin",
  headers: {
    "Content-Type": "application/json",
    "X-CSRF-Token": document.querySelector('meta[name="csrf-token"]').content,
  },
  body: JSON.stringify(payload),
});
```

## 다음 계획

세션 회전 시 새로 발급된 `csrfToken`을 SPA/바닐라 JS 화면의 `<meta>` 태그와 멀티 탭 간에 어떻게 안전하게 동기화해야 할지(로그인 후 강제 리다이렉트 vs 응답 헤더로 토큰 갱신) 정리가 안 되어 일단 `stuck`으로 올린다. 내일 4기 모임에서 오다빈이랑 같이 네트워크 탭 보면서 잡을 예정이다.$md$,
    'stuck',
    '2026-11-20 22:00:00+09',
    '2026-12-02 23:10:00+09'
);

COMMIT;
