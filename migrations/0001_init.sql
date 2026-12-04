-- 비밀번호 해시(bcrypt)와 세션 토큰 난수에 pgcrypto를 쓴다.
CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- 회원: 가입할 때 학년을 고른다. graduation_year는 기수를 받는 해다.
-- 학년 g로 Y년에 가입하면 graduation_year = Y + 4 - g. 그 해 1월 1일(서울)부터 기수가 붙는다.
CREATE TABLE members (
    id               BIGSERIAL PRIMARY KEY,
    login_id         TEXT NOT NULL UNIQUE CHECK (login_id ~ '^[a-z0-9_]{3,20}$'),
    password_hash    TEXT NOT NULL,          -- crypt(pw, gen_salt('bf')). '!'이면 로그인할 수 없는 계정
    display_name     TEXT NOT NULL CHECK (char_length(display_name) BETWEEN 1 AND 30),
    graduation_year  INTEGER CHECK (graduation_year > 2000),   -- 운영진(admin) 계정은 비어 있다
    bio              TEXT NOT NULL DEFAULT '' CHECK (char_length(bio) <= 500),
    github           TEXT NOT NULL DEFAULT '' CHECK (char_length(github) <= 200),
    website          TEXT NOT NULL DEFAULT '' CHECK (char_length(website) <= 200),
    role             TEXT NOT NULL DEFAULT 'member' CHECK (role IN ('admin', 'member')),
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (graduation_year IS NOT NULL OR role = 'admin')
);

-- 세션: 토큰 원문은 쿠키에만 있고, DB에는 sha256만 둔다.
CREATE TABLE sessions (
    token_hash  BYTEA PRIMARY KEY,
    member_id   BIGINT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    expires_at  TIMESTAMPTZ NOT NULL,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX sessions_member_idx ON sessions (member_id);

CREATE TABLE notices (
    id          BIGSERIAL PRIMARY KEY,
    author_id   BIGINT NOT NULL REFERENCES members(id),
    title       TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
    body        TEXT NOT NULL CHECK (char_length(body) <= 50000),
    pinned      BOOLEAN NOT NULL DEFAULT false,
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX notices_order_idx ON notices (pinned DESC, created_at DESC);

-- 챌린지: 회원 누구나 낸다. 기수가 바뀌어도 남는 문제.
CREATE TABLE challenges (
    id          BIGSERIAL PRIMARY KEY,
    author_id   BIGINT NOT NULL REFERENCES members(id),
    title       TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
    summary     TEXT NOT NULL CHECK (char_length(summary) BETWEEN 1 AND 200),
    body        TEXT NOT NULL CHECK (char_length(body) <= 50000),
    category    TEXT NOT NULL,
    difficulty  SMALLINT NOT NULL CHECK (difficulty BETWEEN 1 AND 5),
    tags        TEXT[] NOT NULL DEFAULT '{}',
    created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at  TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- 도전 신청: 누구나 자유롭게 신청하고 그만둘 수 있다. 로그를 쓰면 자동으로 신청된다.
CREATE TABLE participations (
    challenge_id  BIGINT NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
    member_id     BIGINT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    joined_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (challenge_id, member_id)
);
CREATE INDEX participations_member_idx ON participations (member_id);

-- 풀이 로그: 반드시 챌린지 하나에 속한다. 상태는 진행 중 / 해결 / 막힘.
CREATE TABLE logs (
    id            BIGSERIAL PRIMARY KEY,
    challenge_id  BIGINT NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
    author_id     BIGINT NOT NULL REFERENCES members(id),
    title         TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 120),
    body          TEXT NOT NULL CHECK (char_length(body) <= 50000),
    status        TEXT NOT NULL CHECK (status IN ('doing', 'solved', 'stuck')),
    created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX logs_challenge_idx ON logs (challenge_id, created_at DESC);
CREATE INDEX logs_author_idx ON logs (author_id, created_at DESC);
CREATE INDEX logs_created_idx ON logs (created_at DESC);
