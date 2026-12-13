use std::collections::HashSet;

use sqlx::PgPool;

use super::LogItem;
use crate::auth::User;

#[derive(Default)]
pub struct Access {
    member: Option<i64>,
    admin: bool,
    solved: HashSet<i64>,
    authored: HashSet<i64>,
    invited: HashSet<i64>,
}

impl Access {
    pub async fn load(db: &PgPool, viewer: Option<&User>) -> Result<Self, sqlx::Error> {
        let Some(user) = viewer else {
            return Ok(Self::default());
        };
        let solved: Vec<i64> =
            sqlx::query_scalar("SELECT challenge_id FROM challenge_solvers WHERE member_id = $1")
                .bind(user.id)
                .fetch_all(db)
                .await?;
        let authored: Vec<i64> =
            sqlx::query_scalar("SELECT id FROM challenges WHERE author_id = $1")
                .bind(user.id)
                .fetch_all(db)
                .await?;
        let invited: Vec<i64> =
            sqlx::query_scalar("SELECT log_id FROM log_collaborators WHERE member_id = $1")
                .bind(user.id)
                .fetch_all(db)
                .await?;
        Ok(Self {
            member: Some(user.id),
            admin: user.is_admin(),
            solved: solved.into_iter().collect(),
            authored: authored.into_iter().collect(),
            invited: invited.into_iter().collect(),
        })
    }

    pub fn solved(&self, challenge_id: i64) -> bool {
        self.solved.contains(&challenge_id)
    }

    pub fn can_read(&self, log_id: i64, challenge_id: i64, author_id: i64, status: &str) -> bool {
        status == "stuck"
            || self.admin
            || self.member == Some(author_id)
            || self.authored.contains(&challenge_id)
            || self.solved(challenge_id)
            || self.invited.contains(&log_id)
    }

    pub fn mark(&self, items: &mut [LogItem]) {
        for item in items {
            item.locked = !self.can_read(item.id, item.challenge_id, item.author_id, &item.status);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    fn member(id: i64) -> Access {
        Access {
            member: Some(id),
            ..Access::default()
        }
    }

    #[test]
    fn guests_read_only_stuck_logs() {
        let guest = Access::default();
        assert!(guest.can_read(1, 10, 2, "stuck"));
        assert!(!guest.can_read(1, 10, 2, "solved"));
        assert!(!guest.can_read(1, 10, 2, "doing"));
    }

    #[test]
    fn solving_or_setting_the_challenge_opens_its_logs() {
        let mut viewer = member(5);
        assert!(viewer.can_read(1, 10, 5, "doing"));
        assert!(!viewer.can_read(2, 10, 6, "solved"));
        viewer.solved.insert(10);
        assert!(viewer.can_read(2, 10, 6, "solved"));
        assert!(!viewer.can_read(3, 11, 6, "solved"));
        let mut setter = member(7);
        setter.authored.insert(11);
        assert!(setter.can_read(3, 11, 6, "doing"));
    }

    #[test]
    fn invited_members_and_admins_read_the_log() {
        let mut viewer = member(5);
        viewer.invited.insert(4);
        assert!(viewer.can_read(4, 12, 6, "solved"));
        assert!(!viewer.can_read(5, 12, 6, "solved"));
        let admin = Access {
            member: Some(1),
            admin: true,
            ..Access::default()
        };
        assert!(admin.can_read(5, 12, 6, "solved"));
    }
}
