CREATE TABLE awards (
    id BIGSERIAL PRIMARY KEY,
    title TEXT NOT NULL CHECK (char_length(title) BETWEEN 1 AND 80),
    event TEXT NOT NULL CHECK (char_length(event) BETWEEN 1 AND 120),
    awarded_on DATE NOT NULL,
    team TEXT NOT NULL DEFAULT '' CHECK (char_length(team) <= 60),
    link TEXT NOT NULL DEFAULT '' CHECK (char_length(link) <= 300 AND (link = '' OR link ~ '^https?://')),
    note TEXT NOT NULL DEFAULT '' CHECK (char_length(note) <= 500),
    created_by BIGINT REFERENCES members(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ
);
CREATE INDEX awards_order_idx ON awards (awarded_on DESC, id DESC);

CREATE TABLE award_members (
    award_id BIGINT NOT NULL REFERENCES awards(id) ON DELETE CASCADE,
    member_id BIGINT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    position INT NOT NULL,
    PRIMARY KEY (award_id, member_id)
);
CREATE INDEX award_members_member_idx ON award_members (member_id);
