CREATE TABLE password_resets (
    id BIGSERIAL PRIMARY KEY,
    member_id BIGINT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    token_hash BYTEA NOT NULL UNIQUE,
    code TEXT NOT NULL CHECK (code ~ '^[A-Z2-9]{6}$'),
    note TEXT NOT NULL DEFAULT '' CHECK (char_length(note) <= 200),
    status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'approved', 'rejected', 'done', 'canceled')),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    decided_at TIMESTAMPTZ,
    decided_by BIGINT REFERENCES members(id) ON DELETE SET NULL,
    expires_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX password_resets_member_idx ON password_resets (member_id, created_at DESC);
CREATE INDEX password_resets_open_idx ON password_resets (created_at DESC) WHERE status IN ('pending', 'approved');
