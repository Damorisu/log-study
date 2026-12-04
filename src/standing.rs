//! 학년과 기수.
//! 가입할 때 학년을 고르면 기수를 받는 해(graduation_year)를 정해 둔다.
//! 졸업 날짜에 정확히 맞출 수 없으므로 그 해 1월 1일(서울 시각)에 기수가 붙는다.
//! 첫 기수(1기)를 받는 해는 FIRST_COHORT_YEAR(기본 2027)다.

use std::{
    sync::OnceLock,
    time::{SystemTime, UNIX_EPOCH},
};

use serde::{Serializer, ser::SerializeStruct};

static FIRST_COHORT_YEAR: OnceLock<i32> = OnceLock::new();

pub fn init(first_year: i32) {
    let _ = FIRST_COHORT_YEAR.set(first_year);
}

pub fn first_cohort_year() -> i32 {
    *FIRST_COHORT_YEAR.get().unwrap_or(&2027)
}

/// 지금 서울(UTC+9)의 연도
pub fn seoul_year() -> i32 {
    let secs = SystemTime::now()
        .duration_since(UNIX_EPOCH)
        .map_or(0, |d| d.as_secs() as i64);
    seoul_year_at(secs)
}

fn seoul_year_at(unix_secs: i64) -> i32 {
    year_from_days((unix_secs + 9 * 3600).div_euclid(86_400))
}

/// 1970-01-01부터 지난 날 수 → 그레고리력 연도 (H. Hinnant, civil_from_days)
fn year_from_days(days: i64) -> i32 {
    let z = days + 719_468;
    let era = z.div_euclid(146_097);
    let doe = z - era * 146_097;
    let yoe = (doe - doe / 1460 + doe / 36_524 - doe / 146_096) / 365;
    let doy = doe - (365 * yoe + yoe / 4 - yoe / 100);
    let mp = (5 * doy + 2) / 153;
    let year = yoe + era * 400;
    (if mp >= 10 { year + 1 } else { year }) as i32
}

/// 올해 grade학년이면 기수를 받는 해: 3학년은 내년 1월, 1학년은 3년 뒤 1월.
pub fn graduation_year(grade: i32, this_year: i32) -> i32 {
    this_year + 4 - grade
}

#[derive(Debug, PartialEq, Eq)]
pub enum Standing {
    Grade(i32),
    Cohort(i32),
}

pub fn standing(graduation_year: i32, this_year: i32, first_year: i32) -> Standing {
    if this_year >= graduation_year {
        Standing::Cohort((graduation_year - first_year + 1).max(1))
    } else {
        Standing::Grade((4 - (graduation_year - this_year)).max(1))
    }
}

/// 기수 번호 → 그 기수를 받는 해
pub fn cohort_year(cohort: i32) -> i32 {
    first_cohort_year() + cohort - 1
}

/// serde용: graduation_year를 {"kind":"grade","value":3,"label":"3학년"} 꼴로 내보낸다.
/// 비어 있으면 운영진 계정이다.
pub fn serialize<S: Serializer>(graduation_year: &Option<i32>, s: S) -> Result<S::Ok, S::Error> {
    let (kind, value, label) =
        match graduation_year.map(|y| standing(y, seoul_year(), first_cohort_year())) {
            Some(Standing::Grade(g)) => ("grade", g, format!("{g}학년")),
            Some(Standing::Cohort(c)) => ("cohort", c, format!("{c}기")),
            None => ("staff", 0, "운영진".to_string()),
        };
    let mut st = s.serialize_struct("Standing", 3)?;
    st.serialize_field("kind", kind)?;
    st.serialize_field("value", &value)?;
    st.serialize_field("label", &label)?;
    st.end()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn year_boundary_is_new_year_in_seoul() {
        // 2027-01-01 00:00 KST = 2026-12-31 15:00 UTC = 1_798_729_200
        assert_eq!(seoul_year_at(1_798_729_200 - 1), 2026);
        assert_eq!(seoul_year_at(1_798_729_200), 2027);
        assert_eq!(year_from_days(0), 1970);
        assert_eq!(year_from_days(-1), 1969);
        assert_eq!(year_from_days(11_016), 2000); // 2000-02-29
    }

    #[test]
    fn third_graders_become_first_cohort_in_january() {
        let grad = graduation_year(3, 2026);
        assert_eq!(grad, 2027);
        assert_eq!(standing(grad, 2026, 2027), Standing::Grade(3));
        assert_eq!(standing(grad, 2027, 2027), Standing::Cohort(1));
    }

    #[test]
    fn grades_advance_each_january() {
        let first_grader = graduation_year(1, 2026);
        assert_eq!(first_grader, 2029);
        assert_eq!(standing(first_grader, 2026, 2027), Standing::Grade(1));
        assert_eq!(standing(first_grader, 2027, 2027), Standing::Grade(2));
        assert_eq!(standing(first_grader, 2028, 2027), Standing::Grade(3));
        assert_eq!(standing(first_grader, 2029, 2027), Standing::Cohort(3));
    }

    #[test]
    fn later_signups_get_later_cohorts() {
        // 2027년에 3학년으로 가입하면 2028년 1월에 2기
        let grad = graduation_year(3, 2027);
        assert_eq!(standing(grad, 2028, 2027), Standing::Cohort(2));
    }
}
