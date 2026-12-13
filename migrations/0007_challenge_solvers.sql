CREATE VIEW challenge_solvers AS
    SELECT challenge_id, author_id AS member_id FROM logs WHERE status = 'solved'
    UNION
    SELECT l.challenge_id, lc.member_id
    FROM log_collaborators lc JOIN logs l ON l.id = lc.log_id
    WHERE lc.status = 'accepted' AND l.status = 'solved';
