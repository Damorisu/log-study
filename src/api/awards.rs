use super::{Id, text, url};
use crate::{
    AppState,
    auth::{Auth, Viewer},
    error::{ApiResult, AppError, bad},
};
use axum::{
    Json, Router,
    extract::{Path, Query, State},
    routing::get,
};
use serde::{Deserialize, Serialize};
use sqlx::{FromRow, Postgres, Transaction};

macro_rules! award_items {
    ($rest:literal) => { concat!(
        "SELECT id, title, event, to_char(awarded_on, 'YYYY-MM-DD') AS awarded_on, team, link, note FROM awards ", $rest
    ) };
}

pub fn router() -> Router<AppState> {
    Router::new()
        .route("/awards", get(list).post(create))
        .route("/awards/{id}", get(detail).put(update).delete(remove))
}

#[derive(Serialize, FromRow)]
struct Award {
    id: i64,
    title: String,
    event: String,
    awarded_on: String,
    team: String,
    link: String,
    note: String,
}
#[derive(Serialize, FromRow)]
struct Member {
    #[serde(skip)]
    award_id: i64,
    login_id: String,
    display_name: String,
    #[serde(rename = "standing", serialize_with = "crate::standing::serialize")]
    graduation_year: Option<i32>,
}
#[derive(Serialize)]
struct Item {
    #[serde(flatten)]
    award: Award,
    members: Vec<Member>,
    can_edit: bool,
}
#[derive(Deserialize)]
struct Limits {
    limit: Option<i64>,
}
fn limit(value: Option<i64>) -> Result<i64, AppError> {
    match value.unwrap_or(200) {
        n @ 1..=200 => Ok(n),
        _ => Err(bad("limit은 1~200이어야 합니다.")),
    }
}
async fn items(s: &AppState, awards: Vec<Award>, can_edit: bool) -> Result<Vec<Item>, AppError> {
    let ids: Vec<_> = awards.iter().map(|a| a.id).collect();
    let members: Vec<Member> = sqlx::query_as(
        "SELECT am.award_id, m.login_id, m.display_name, m.graduation_year
         FROM award_members am JOIN members m ON m.id = am.member_id
         WHERE am.award_id = ANY($1) ORDER BY am.position",
    )
    .bind(&ids)
    .fetch_all(&s.db)
    .await?;
    let mut grouped = std::collections::HashMap::<i64, Vec<Member>>::new();
    for member in members {
        grouped.entry(member.award_id).or_default().push(member);
    }
    Ok(awards
        .into_iter()
        .map(|award| Item {
            members: grouped.remove(&award.id).unwrap_or_default(),
            award,
            can_edit,
        })
        .collect())
}
async fn list(
    State(s): State<AppState>,
    Viewer(viewer): Viewer,
    Query(q): Query<Limits>,
) -> ApiResult<Vec<Item>> {
    let awards = sqlx::query_as(award_items!("ORDER BY awarded_on DESC, id DESC LIMIT $1"))
        .bind(limit(q.limit)?)
        .fetch_all(&s.db)
        .await?;
    Ok(Json(
        items(&s, awards, viewer.is_some_and(|v| v.is_admin())).await?,
    ))
}
async fn detail(
    State(s): State<AppState>,
    Viewer(viewer): Viewer,
    Path(id): Path<i64>,
) -> ApiResult<Item> {
    let award = sqlx::query_as(award_items!("WHERE id = $1"))
        .bind(id)
        .fetch_optional(&s.db)
        .await?
        .ok_or(AppError::NotFound)?;
    let item = items(&s, vec![award], viewer.is_some_and(|v| v.is_admin()))
        .await?
        .pop()
        .ok_or(AppError::NotFound)?;
    Ok(Json(item))
}
#[derive(Deserialize)]
struct Input {
    title: String,
    event: String,
    awarded_on: String,
    team: String,
    link: String,
    note: String,
    members: Vec<String>,
}
fn date(value: &str) -> Result<(), AppError> {
    let invalid = || bad("수상일은 YYYY-MM-DD 형식의 유효한 날짜여야 합니다.");
    let b = value.as_bytes();
    if b.len() != 10
        || b[4] != b'-'
        || b[7] != b'-'
        || !b
            .iter()
            .enumerate()
            .all(|(i, c)| i == 4 || i == 7 || c.is_ascii_digit())
    {
        return Err(invalid());
    }
    let year: u32 = value[..4].parse().map_err(|_| invalid())?;
    let month: u32 = value[5..7].parse().map_err(|_| invalid())?;
    let day: u32 = value[8..].parse().map_err(|_| invalid())?;
    let days = match month {
        4 | 6 | 9 | 11 => 30,
        2 => {
            if year.is_multiple_of(400) || (year.is_multiple_of(4) && !year.is_multiple_of(100)) {
                29
            } else {
                28
            }
        }
        1 | 3 | 5 | 7 | 8 | 10 | 12 => 31,
        _ => 0,
    };
    if year == 0 || day == 0 || day > days {
        return Err(invalid());
    }
    Ok(())
}
fn validate(mut input: Input) -> Result<Input, AppError> {
    input.title = text(&input.title, "수상명", 1, 80)?;
    input.event = text(&input.event, "행사명", 1, 120)?;
    input.team = text(&input.team, "팀 이름", 0, 60)?;
    input.note = text(&input.note, "비고", 0, 500)?;
    input.link = url(&input.link, "링크", 300)?;
    date(&input.awarded_on)?;
    if input.members.len() > 20 {
        return Err(bad("구성원은 20명까지 입력하세요."));
    }
    let mut seen = std::collections::HashSet::new();
    input.members.retain(|m| seen.insert(m.clone()));
    Ok(input)
}
async fn prepare(tx: &mut Transaction<'_, Postgres>, input: &Input) -> Result<Vec<i64>, AppError> {
    let valid: bool = sqlx::query_scalar("SELECT $1::text::date BETWEEN DATE '2000-01-01' AND (now() AT TIME ZONE 'Asia/Seoul')::date + 1")
        .bind(&input.awarded_on).fetch_one(&mut **tx).await?;
    if !valid {
        return Err(bad(
            "수상일은 2000-01-01부터 오늘(서울)+1일까지 입력하세요.",
        ));
    }
    let rows: Vec<(i64, String)> =
        sqlx::query_as("SELECT id, login_id FROM members WHERE login_id = ANY($1) FOR KEY SHARE")
            .bind(&input.members)
            .fetch_all(&mut **tx)
            .await?;
    let mut ids = Vec::new();
    let mut missing = Vec::new();
    for login in &input.members {
        match rows.iter().find(|(_, l)| l == login) {
            Some((id, _)) => ids.push(*id),
            None => missing.push(login.as_str()),
        }
    }
    if !missing.is_empty() {
        return Err(bad(format!("없는 회원 ID: {}", missing.join(", "))));
    }
    Ok(ids)
}
async fn insert_members(
    tx: &mut Transaction<'_, Postgres>,
    id: i64,
    members: &[i64],
) -> Result<(), AppError> {
    sqlx::query("INSERT INTO award_members (award_id, member_id, position) SELECT $1, member_id, (ordinality - 1)::int FROM unnest($2::bigint[]) WITH ORDINALITY AS t(member_id, ordinality)")
        .bind(id).bind(members).execute(&mut **tx).await?;
    Ok(())
}
async fn create(
    State(s): State<AppState>,
    Auth(user): Auth,
    Json(input): Json<Input>,
) -> ApiResult<Id> {
    if !user.is_admin() {
        return Err(AppError::Forbidden);
    }
    let input = validate(input)?;
    let mut tx = s.db.begin().await?;
    let members = prepare(&mut tx, &input).await?;
    let id = sqlx::query_scalar("INSERT INTO awards (title, event, awarded_on, team, link, note, created_by) VALUES ($1, $2, $3::text::date, $4, $5, $6, $7) RETURNING id")
        .bind(&input.title).bind(&input.event).bind(&input.awarded_on).bind(&input.team).bind(&input.link).bind(&input.note).bind(user.id).fetch_one(&mut *tx).await?;
    insert_members(&mut tx, id, &members).await?;
    tx.commit().await?;
    Ok(Json(Id { id }))
}
async fn update(
    State(s): State<AppState>,
    Auth(user): Auth,
    Path(id): Path<i64>,
    Json(input): Json<Input>,
) -> ApiResult<Id> {
    if !user.is_admin() {
        return Err(AppError::Forbidden);
    }
    let input = validate(input)?;
    let mut tx = s.db.begin().await?;
    let members = prepare(&mut tx, &input).await?;
    let result = sqlx::query("UPDATE awards SET title=$2, event=$3, awarded_on=$4::text::date, team=$5, link=$6, note=$7, updated_at=now() WHERE id=$1")
        .bind(id).bind(&input.title).bind(&input.event).bind(&input.awarded_on).bind(&input.team).bind(&input.link).bind(&input.note).execute(&mut *tx).await?;
    if result.rows_affected() == 0 {
        return Err(AppError::NotFound);
    }
    sqlx::query("DELETE FROM award_members WHERE award_id=$1")
        .bind(id)
        .execute(&mut *tx)
        .await?;
    insert_members(&mut tx, id, &members).await?;
    tx.commit().await?;
    Ok(Json(Id { id }))
}
async fn remove(State(s): State<AppState>, Auth(user): Auth, Path(id): Path<i64>) -> ApiResult<Id> {
    if !user.is_admin() {
        return Err(AppError::Forbidden);
    }
    let result = sqlx::query("DELETE FROM awards WHERE id=$1")
        .bind(id)
        .execute(&s.db)
        .await?;
    if result.rows_affected() == 0 {
        return Err(AppError::NotFound);
    }
    Ok(Json(Id { id }))
}

#[cfg(test)]
mod tests {
    use super::*;
    #[test]
    fn dates_and_limits() {
        for d in ["1999-12-31", "2000-01-01", "2000-02-29", "2024-02-29"] {
            assert!(date(d).is_ok());
        }
        for d in [
            "0000-01-01",
            "2100-02-29",
            "2025-02-29",
            "2024-04-31",
            "2024-00-01",
            "2024-01-00",
            "2024-1-01",
            "２０２４-01-01",
        ] {
            assert!(date(d).is_err());
        }
        assert_eq!(limit(None).ok(), Some(200));
        for n in [1, 200] {
            assert_eq!(limit(Some(n)).ok(), Some(n));
        }
        for n in [0, 201, -1] {
            assert!(limit(Some(n)).is_err());
        }
    }
    fn input() -> Input {
        Input {
            title: " 대상 ".into(),
            event: "대회".into(),
            awarded_on: "2024-01-01".into(),
            team: String::new(),
            link: String::new(),
            note: String::new(),
            members: vec!["alice".into(), "bob".into(), "alice".into()],
        }
    }
    #[test]
    fn fields_and_members() {
        let valid = validate(input()).ok().unwrap();
        assert_eq!(valid.title, "대상");
        assert_eq!(valid.members, ["alice", "bob"]);
        let mut i = input();
        i.link = format!("https://{}", "a".repeat(292));
        assert!(validate(i).is_ok());
        let mut i = input();
        i.link = "a".repeat(301);
        assert!(validate(i).is_err());
        let mut i = input();
        i.link = "ftp://example.com".into();
        assert!(validate(i).is_err());
        let mut i = input();
        i.members = vec!["alice".into(); 21];
        assert!(validate(i).is_err());
        for (field, max) in [("title", 80), ("event", 120), ("team", 60), ("note", 500)] {
            let mut i = input();
            let value = "가".repeat(max + 1);
            match field {
                "title" => i.title = value,
                "event" => i.event = value,
                "team" => i.team = value,
                _ => i.note = value,
            }
            assert!(validate(i).is_err());
        }
    }
    #[tokio::test]
    #[ignore = "requires DATABASE_URL pointing to a test PostgreSQL database"]
    async fn database_validation_and_membership_order() {
        let db = sqlx::PgPool::connect(&std::env::var("DATABASE_URL").unwrap())
            .await
            .unwrap();
        let mut tx = db.begin().await.unwrap();
        sqlx::raw_sql(
            "CREATE TEMP TABLE members (id BIGINT PRIMARY KEY, login_id TEXT UNIQUE);
            CREATE TEMP TABLE awards (id BIGINT PRIMARY KEY);
            CREATE TEMP TABLE award_members (
                award_id BIGINT REFERENCES awards(id) ON DELETE CASCADE,
                member_id BIGINT REFERENCES members(id) ON DELETE CASCADE,
                position INT, PRIMARY KEY (award_id, member_id));
            INSERT INTO members VALUES (1, 'alice'), (2, 'bob');
            INSERT INTO awards VALUES (1);",
        )
        .execute(&mut *tx)
        .await
        .unwrap();
        let i = validate(input()).ok().unwrap();
        let ids = prepare(&mut tx, &i).await.ok().unwrap();
        assert_eq!(ids, [1, 2]);
        insert_members(&mut tx, 1, &ids).await.ok().unwrap();
        let ordered: Vec<i64> = sqlx::query_scalar(
            "SELECT member_id FROM award_members WHERE award_id = 1 ORDER BY position",
        )
        .fetch_all(&mut *tx)
        .await
        .unwrap();
        assert_eq!(ordered, ids);
        let mut i = input();
        i.members = vec!["missing".into()];
        assert!(matches!(prepare(&mut tx, &i).await,
            Err(AppError::BadRequest(message)) if message == "없는 회원 ID: missing"));
        i.awarded_on = "1999-12-31".into();
        assert!(matches!(
            prepare(&mut tx, &i).await,
            Err(AppError::BadRequest(_))
        ));
        i.awarded_on = "9999-12-31".into();
        assert!(matches!(
            prepare(&mut tx, &i).await,
            Err(AppError::BadRequest(_))
        ));
        tx.rollback().await.unwrap();
    }
}
