use crate::error::AppError;
use std::{
    collections::HashMap,
    hash::Hash,
    sync::Mutex,
    time::{Duration, Instant},
};
pub type Rates<K> = Mutex<HashMap<K, (u32, Instant)>>;

const MAX_KEYS: usize = 10_000;

pub fn reserve<K: Eq + Hash>(
    rates: &Rates<K>,
    key: K,
    limit: u32,
    window: Duration,
) -> Result<(), AppError> {
    let mut map = rates.lock().unwrap_or_else(|e| e.into_inner());
    map.retain(|_, (_, at)| at.elapsed() < window);
    if map.len() >= MAX_KEYS && !map.contains_key(&key) {
        return Err(AppError::TooManyRequests);
    }
    let (count, _) = map.entry(key).or_insert((0, Instant::now()));
    if *count >= limit {
        return Err(AppError::TooManyRequests);
    }
    *count += 1;
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn distinct_keys_are_bounded_without_evicting_active_limits() {
        let rates = Mutex::new(HashMap::new());
        let window = Duration::from_secs(600);
        for key in 0..MAX_KEYS {
            rates.lock().unwrap().insert(key, (1, Instant::now()));
        }
        assert!(matches!(
            reserve(&rates, MAX_KEYS, 2, window),
            Err(AppError::TooManyRequests)
        ));
        assert!(reserve(&rates, 0, 2, window).is_ok());
        assert!(matches!(
            reserve(&rates, 0, 2, window),
            Err(AppError::TooManyRequests)
        ));
        rates
            .lock()
            .unwrap()
            .insert(1, (1, Instant::now() - window));
        assert!(reserve(&rates, MAX_KEYS, 2, window).is_ok());
        assert_eq!(rates.lock().unwrap().len(), MAX_KEYS);
    }
}
