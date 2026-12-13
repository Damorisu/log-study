-- Generic English placeholder seed data for development and README screenshots.
-- Expects migrations/0001_init.sql and the pre-seeded 'admin' account.

BEGIN;

-- 1. Members (9): member1..member9
INSERT INTO members (login_id, password_hash, display_name, graduation_year, bio, role, created_at) VALUES
    ('member1', '!', 'Member 1', 2027, 'Short bio for member 1.', 'member', '2026-03-01 10:00:00+09'),
    ('member2', '!', 'Member 2', 2027, '',                        'member', '2026-03-01 14:00:00+09'),
    ('member3', '!', 'Member 3', 2027, '',                        'member', '2026-03-02 11:00:00+09'),
    ('member4', '!', 'Member 4', 2028, 'Short bio for member 4.', 'member', '2026-03-02 16:00:00+09'),
    ('member5', '!', 'Member 5', 2028, '',                        'member', '2026-03-03 10:30:00+09'),
    ('member6', '!', 'Member 6', 2028, '',                        'member', '2026-03-03 15:00:00+09'),
    ('member7', '!', 'Member 7', 2029, '',                        'member', '2026-03-04 11:30:00+09'),
    ('member8', '!', 'Member 8', 2029, '',                        'member', '2026-03-04 17:00:00+09'),
    ('member9', '!', 'Member 9', 2029, '',                        'member', '2026-03-05 12:00:00+09');

-- 2. Notices (3): authored by admin, only Notice 1 pinned
INSERT INTO notices (author_id, title, body, pinned, created_at, updated_at) VALUES
(
    (SELECT id FROM members WHERE login_id = 'admin'),
    'Notice 1',
    $md$## Heading

- Placeholder list item one for notice 1.
- Placeholder list item two for notice 1.

Short placeholder paragraph for notice 1 showing general sample text below a list.$md$,
    true,
    '2026-03-10 10:00:00+09',
    '2026-03-10 10:00:00+09'
),
(
    (SELECT id FROM members WHERE login_id = 'admin'),
    'Notice 2',
    $md$## Heading

- Placeholder list item one for notice 2.
- Placeholder list item two for notice 2.

Short placeholder paragraph for notice 2 showing general sample text below a list.$md$,
    false,
    '2026-06-15 14:00:00+09',
    '2026-06-15 14:00:00+09'
),
(
    (SELECT id FROM members WHERE login_id = 'admin'),
    'Notice 3',
    $md$## Heading

- Placeholder list item one for notice 3.
- Placeholder list item two for notice 3.

Short placeholder paragraph for notice 3 showing general sample text below a list.$md$,
    false,
    '2026-11-20 18:00:00+09',
    '2026-11-20 18:00:00+09'
);

-- 3. Challenges (6): one per category, difficulty bronze..diamond, authors member1..member3
INSERT INTO challenges (author_id, title, summary, body, category, difficulty, tags, created_at, updated_at) VALUES
(
    (SELECT id FROM members WHERE login_id = 'member1'),
    'Challenge 1',
    'One-line summary for challenge 1.',
    $md$## Problem

Placeholder problem description for challenge 1 outlining the expected input and output behavior.

## Example

```text
input: sample_1
output: result_1
```

## Hints

- Placeholder hint one for challenge 1.
- Placeholder hint two for challenge 1.$md$,
    'algorithm',
    3,
    ARRAY['sample', 'basics'],
    '2026-03-15 19:00:00+09',
    '2026-03-15 19:00:00+09'
),
(
    (SELECT id FROM members WHERE login_id = 'member2'),
    'Challenge 2',
    'One-line summary for challenge 2.',
    $md$## Problem

Placeholder problem description for challenge 2 outlining the expected input and output behavior.

## Example

```text
input: sample_2
output: result_2
```

## Hints

- Placeholder hint one for challenge 2.
- Placeholder hint two for challenge 2.$md$,
    'web',
    8,
    ARRAY['sample', 'demo', 'guide'],
    '2026-04-18 19:00:00+09',
    '2026-04-18 19:00:00+09'
),
(
    (SELECT id FROM members WHERE login_id = 'member3'),
    'Challenge 3',
    'One-line summary for challenge 3.',
    $md$## Problem

Placeholder problem description for challenge 3 outlining the expected input and output behavior.

## Example

```text
input: sample_3
output: result_3
```

## Hints

- Placeholder hint one for challenge 3.
- Placeholder hint two for challenge 3.$md$,
    'systems',
    13,
    ARRAY['core', 'practice'],
    '2026-05-22 19:00:00+09',
    '2026-05-22 19:00:00+09'
),
(
    (SELECT id FROM members WHERE login_id = 'member1'),
    'Challenge 4',
    'One-line summary for challenge 4.',
    $md$## Problem

Placeholder problem description for challenge 4 outlining the expected input and output behavior.

## Example

```text
input: sample_4
output: result_4
```

## Hints

- Placeholder hint one for challenge 4.
- Placeholder hint two for challenge 4.$md$,
    'security',
    18,
    ARRAY['core', 'review', 'notes'],
    '2026-06-25 19:00:00+09',
    '2026-06-25 19:00:00+09'
),
(
    (SELECT id FROM members WHERE login_id = 'member2'),
    'Challenge 5',
    'One-line summary for challenge 5.',
    $md$## Problem

Placeholder problem description for challenge 5 outlining the expected input and output behavior.

## Example

```text
input: sample_5
output: result_5
```

## Hints

- Placeholder hint one for challenge 5.
- Placeholder hint two for challenge 5.$md$,
    'data',
    23,
    ARRAY['practice', 'study'],
    '2026-08-05 19:00:00+09',
    '2026-08-05 19:00:00+09'
),
(
    (SELECT id FROM members WHERE login_id = 'member3'),
    'Challenge 6',
    'One-line summary for challenge 6.',
    $md$## Problem

Placeholder problem description for challenge 6 outlining the expected input and output behavior.

## Example

```text
input: sample_6
output: result_6
```

## Hints

- Placeholder hint one for challenge 6.
- Placeholder hint two for challenge 6.$md$,
    'etc',
    13,
    ARRAY['demo', 'topic', 'extra'],
    '2026-09-12 19:00:00+09',
    '2026-09-12 19:00:00+09'
);

-- 4. Logs (14): solved 7, doing 4, stuck 3 across member1..member9
INSERT INTO logs (challenge_id, author_id, title, body, status, created_at, updated_at) VALUES
(
    (SELECT id FROM challenges WHERE title = 'Challenge 1'),
    (SELECT id FROM members WHERE login_id = 'member2'),
    'Log 1',
    $md$## Tried

Placeholder sentence describing the approach taken in log 1.

## Stuck at

Placeholder sentence describing the issue encountered in log 1.

```text
case: sample_1
result: ok
```

## Next

Placeholder sentence describing the next step for log 1.$md$,
    'solved',
    '2026-04-02 20:00:00+09',
    '2026-04-03 10:00:00+09'
),
(
    (SELECT id FROM challenges WHERE title = 'Challenge 1'),
    (SELECT id FROM members WHERE login_id = 'member4'),
    'Log 2',
    $md$## Tried

Placeholder sentence describing the approach taken in log 2.

## Stuck at

Placeholder sentence describing the issue encountered in log 2.

```text
case: sample_2
result: ok
```

## Next

Placeholder sentence describing the next step for log 2.$md$,
    'solved',
    '2026-04-12 21:00:00+09',
    '2026-04-13 11:00:00+09'
),
(
    (SELECT id FROM challenges WHERE title = 'Challenge 1'),
    (SELECT id FROM members WHERE login_id = 'member7'),
    'Log 3',
    $md$## Tried

Placeholder sentence describing the approach taken in log 3.

## Stuck at

Placeholder sentence describing the issue encountered in log 3.

```text
case: sample_3
result: pending
```

## Next

Placeholder sentence describing the next step for log 3.$md$,
    'doing',
    '2026-04-25 19:30:00+09',
    '2026-04-27 18:00:00+09'
),
(
    (SELECT id FROM challenges WHERE title = 'Challenge 2'),
    (SELECT id FROM members WHERE login_id = 'member3'),
    'Log 4',
    $md$## Tried

Placeholder sentence describing the approach taken in log 4.

## Stuck at

Placeholder sentence describing the issue encountered in log 4.

```text
case: sample_4
result: ok
```

## Next

Placeholder sentence describing the next step for log 4.$md$,
    'solved',
    '2026-05-02 20:15:00+09',
    '2026-05-03 09:30:00+09'
),
(
    (SELECT id FROM challenges WHERE title = 'Challenge 2'),
    (SELECT id FROM members WHERE login_id = 'member5'),
    'Log 5',
    $md$## Tried

Placeholder sentence describing the approach taken in log 5.

## Stuck at

Placeholder sentence describing the issue encountered in log 5.

```text
case: sample_5
result: ok
```

## Next

Placeholder sentence describing the next step for log 5.$md$,
    'solved',
    '2026-05-19 22:00:00+09',
    '2026-05-20 14:00:00+09'
),
(
    (SELECT id FROM challenges WHERE title = 'Challenge 2'),
    (SELECT id FROM members WHERE login_id = 'member8'),
    'Log 6',
    $md$## Tried

Placeholder sentence describing the approach taken in log 6.

## Stuck at

Placeholder sentence describing the issue encountered in log 6.

```text
case: sample_6
result: blocked
```

## Next

Placeholder sentence describing the next step for log 6.$md$,
    'stuck',
    '2026-06-01 21:40:00+09',
    '2026-06-03 16:00:00+09'
),
(
    (SELECT id FROM challenges WHERE title = 'Challenge 3'),
    (SELECT id FROM members WHERE login_id = 'member1'),
    'Log 7',
    $md$## Tried

Placeholder sentence describing the approach taken in log 7.

## Stuck at

Placeholder sentence describing the issue encountered in log 7.

```text
case: sample_7
result: ok
```

## Next

Placeholder sentence describing the next step for log 7.$md$,
    'solved',
    '2026-06-08 20:30:00+09',
    '2026-06-09 12:00:00+09'
),
(
    (SELECT id FROM challenges WHERE title = 'Challenge 3'),
    (SELECT id FROM members WHERE login_id = 'member6'),
    'Log 8',
    $md$## Tried

Placeholder sentence describing the approach taken in log 8.

## Stuck at

Placeholder sentence describing the issue encountered in log 8.

```text
case: sample_8
result: blocked
```

## Next

Placeholder sentence describing the next step for log 8.$md$,
    'stuck',
    '2026-07-08 22:10:00+09',
    '2026-07-10 15:20:00+09'
),
(
    (SELECT id FROM challenges WHERE title = 'Challenge 4'),
    (SELECT id FROM members WHERE login_id = 'member2'),
    'Log 9',
    $md$## Tried

Placeholder sentence describing the approach taken in log 9.

## Stuck at

Placeholder sentence describing the issue encountered in log 9.

```text
case: sample_9
result: ok
```

## Next

Placeholder sentence describing the next step for log 9.$md$,
    'solved',
    '2026-07-18 19:45:00+09',
    '2026-07-19 13:00:00+09'
),
(
    (SELECT id FROM challenges WHERE title = 'Challenge 4'),
    (SELECT id FROM members WHERE login_id = 'member9'),
    'Log 10',
    $md$## Tried

Placeholder sentence describing the approach taken in log 10.

## Stuck at

Placeholder sentence describing the issue encountered in log 10.

```text
case: sample_10
result: pending
```

## Next

Placeholder sentence describing the next step for log 10.$md$,
    'doing',
    '2026-08-22 21:20:00+09',
    '2026-08-25 17:10:00+09'
),
(
    (SELECT id FROM challenges WHERE title = 'Challenge 5'),
    (SELECT id FROM members WHERE login_id = 'member3'),
    'Log 11',
    $md$## Tried

Placeholder sentence describing the approach taken in log 11.

## Stuck at

Placeholder sentence describing the issue encountered in log 11.

```text
case: sample_11
result: ok
```

## Next

Placeholder sentence describing the next step for log 11.$md$,
    'solved',
    '2026-08-29 20:00:00+09',
    '2026-08-30 10:40:00+09'
),
(
    (SELECT id FROM challenges WHERE title = 'Challenge 5'),
    (SELECT id FROM members WHERE login_id = 'member4'),
    'Log 12',
    $md$## Tried

Placeholder sentence describing the approach taken in log 12.

## Stuck at

Placeholder sentence describing the issue encountered in log 12.

```text
case: sample_12
result: blocked
```

## Next

Placeholder sentence describing the next step for log 12.$md$,
    'stuck',
    '2026-10-04 23:00:00+09',
    '2026-10-06 19:00:00+09'
),
(
    (SELECT id FROM challenges WHERE title = 'Challenge 6'),
    (SELECT id FROM members WHERE login_id = 'member1'),
    'Log 13',
    $md$## Tried

Placeholder sentence describing the approach taken in log 13.

## Stuck at

Placeholder sentence describing the issue encountered in log 13.

```text
case: sample_13
result: pending
```

## Next

Placeholder sentence describing the next step for log 13.$md$,
    'doing',
    '2026-11-11 21:30:00+09',
    '2026-11-18 20:00:00+09'
),
(
    (SELECT id FROM challenges WHERE title = 'Challenge 6'),
    (SELECT id FROM members WHERE login_id = 'member5'),
    'Log 14',
    $md$## Tried

Placeholder sentence describing the approach taken in log 14.

## Stuck at

Placeholder sentence describing the issue encountered in log 14.

```text
case: sample_14
result: pending
```

## Next

Placeholder sentence describing the next step for log 14.$md$,
    'doing',
    '2026-12-03 18:00:00+09',
    '2026-12-03 18:00:00+09'
);

-- 5. Participations: challenge authors, log authors, and extra members without logs
INSERT INTO participations (challenge_id, member_id, joined_at)
SELECT id, author_id, created_at
FROM challenges;

INSERT INTO participations (challenge_id, member_id, joined_at)
SELECT challenge_id, author_id, MIN(created_at) - INTERVAL '1 day'
FROM logs
GROUP BY challenge_id, author_id
ON CONFLICT (challenge_id, member_id) DO NOTHING;

INSERT INTO participations (challenge_id, member_id, joined_at) VALUES
    ((SELECT id FROM challenges WHERE title = 'Challenge 1'), (SELECT id FROM members WHERE login_id = 'member6'), '2026-03-20 18:00:00+09'),
    ((SELECT id FROM challenges WHERE title = 'Challenge 2'), (SELECT id FROM members WHERE login_id = 'member7'), '2026-04-25 18:00:00+09'),
    ((SELECT id FROM challenges WHERE title = 'Challenge 3'), (SELECT id FROM members WHERE login_id = 'member8'), '2026-06-01 18:00:00+09'),
    ((SELECT id FROM challenges WHERE title = 'Challenge 4'), (SELECT id FROM members WHERE login_id = 'member5'), '2026-07-05 18:00:00+09'),
    ((SELECT id FROM challenges WHERE title = 'Challenge 5'), (SELECT id FROM members WHERE login_id = 'member9'), '2026-08-15 18:00:00+09'),
    ((SELECT id FROM challenges WHERE title = 'Challenge 6'), (SELECT id FROM members WHERE login_id = 'member4'), '2026-09-20 18:00:00+09');

COMMIT;
