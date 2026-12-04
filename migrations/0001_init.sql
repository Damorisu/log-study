-- 회원: 기수(cohort)로 세대를 구분한다. 인증 정보는 2차에서 추가한다.
CREATE TABLE members (
    id          BIGSERIAL PRIMARY KEY,
    handle      TEXT NOT NULL UNIQUE,
    name        TEXT NOT NULL,
    cohort      INTEGER NOT NULL CHECK (cohort > 0),
    role        TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE notices (
    id          BIGSERIAL PRIMARY KEY,
    author_id   BIGINT NOT NULL REFERENCES members(id),
    title       TEXT NOT NULL,
    body        TEXT NOT NULL,
    pinned      BOOLEAN NOT NULL DEFAULT false,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 챌린지: 기수가 바뀌어도 남는 문제. cohort는 출제된 기수.
CREATE TABLE challenges (
    id          BIGSERIAL PRIMARY KEY,
    author_id   BIGINT NOT NULL REFERENCES members(id),
    title       TEXT NOT NULL,
    summary     TEXT NOT NULL,
    body        TEXT NOT NULL,
    category    TEXT NOT NULL,
    difficulty  SMALLINT NOT NULL CHECK (difficulty BETWEEN 1 AND 5),
    tags        TEXT[] NOT NULL DEFAULT '{}',
    cohort      INTEGER NOT NULL CHECK (cohort > 0),
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 풀이 로그: 반드시 챌린지 하나에 속한다. 상태는 진행 중 / 해결 / 막힘.
CREATE TABLE logs (
    id            BIGSERIAL PRIMARY KEY,
    challenge_id  BIGINT NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
    author_id     BIGINT NOT NULL REFERENCES members(id),
    title         TEXT NOT NULL,
    body          TEXT NOT NULL,
    status        TEXT NOT NULL CHECK (status IN ('doing', 'solved', 'stuck')),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX logs_challenge_idx ON logs (challenge_id, created_at DESC);
CREATE INDEX logs_created_idx ON logs (created_at DESC);
CREATE INDEX notices_order_idx ON notices (pinned DESC, created_at DESC);
