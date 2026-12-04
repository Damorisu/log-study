CREATE TABLE comments (
    id BIGSERIAL PRIMARY KEY,
    notice_id BIGINT REFERENCES notices(id) ON DELETE CASCADE,
    challenge_id BIGINT REFERENCES challenges(id) ON DELETE CASCADE,
    log_id BIGINT REFERENCES logs(id) ON DELETE CASCADE,
    parent_id BIGINT REFERENCES comments(id) ON DELETE CASCADE,
    author_id BIGINT NOT NULL REFERENCES members(id),
    body TEXT NOT NULL CHECK (char_length(body) <= 5000),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ,
    deleted_at TIMESTAMPTZ,
    CHECK (num_nonnulls(notice_id, challenge_id, log_id) = 1),
    CHECK (deleted_at IS NOT NULL OR char_length(body) >= 1)
);
CREATE INDEX comments_notice_idx ON comments(notice_id, created_at, id);
CREATE INDEX comments_challenge_idx ON comments(challenge_id, created_at, id);
CREATE INDEX comments_log_idx ON comments(log_id, created_at, id);
CREATE INDEX comments_parent_idx ON comments(parent_id);
