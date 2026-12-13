ALTER TABLE challenges DROP CONSTRAINT challenges_difficulty_check;
UPDATE challenges SET difficulty = (difficulty - 1) * 5 + 3;
ALTER TABLE challenges ADD CONSTRAINT challenges_difficulty_check CHECK (difficulty BETWEEN 1 AND 30);

CREATE TABLE difficulty_votes (
    challenge_id  BIGINT NOT NULL REFERENCES challenges(id) ON DELETE CASCADE,
    member_id     BIGINT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    level         SMALLINT NOT NULL CHECK (level BETWEEN 1 AND 30),
    voted_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
    PRIMARY KEY (challenge_id, member_id)
);

CREATE TABLE log_collaborators (
    log_id        BIGINT NOT NULL REFERENCES logs(id) ON DELETE CASCADE,
    member_id     BIGINT NOT NULL REFERENCES members(id) ON DELETE CASCADE,
    status        TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted')),
    invited_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
    accepted_at   TIMESTAMPTZ,
    PRIMARY KEY (log_id, member_id)
);
CREATE INDEX log_collaborators_member ON log_collaborators (member_id, status);
