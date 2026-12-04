CREATE TABLE uploads (
    sha256 TEXT NOT NULL CHECK (sha256 ~ '^[0-9a-f]{64}$'),
    member_id BIGINT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    mime TEXT NOT NULL CHECK (mime IN ('image/png', 'image/jpeg', 'image/gif', 'image/webp')),
    size BIGINT NOT NULL CHECK (size BETWEEN 1 AND 10485760),
    width INTEGER NOT NULL CHECK (width > 0),
    height INTEGER NOT NULL CHECK (height > 0),
    created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX uploads_member_time_idx ON uploads(member_id, created_at);
CREATE INDEX uploads_sha_idx ON uploads(sha256);
CREATE TABLE link_previews (
    url TEXT PRIMARY KEY,
    data JSONB NOT NULL,
    fetched_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
