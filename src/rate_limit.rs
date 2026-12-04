use crate::error::AppError;
use std::{
    collections::HashMap,
    hash::Hash,
    sync::Mutex,
    time::{Duration, Instant},
};
pub fn reserve<K: Eq + Hash>(
    rates: &Mutex<HashMap<K, (u32, Instant)>>,
    key: K,
    limit: u32,
    window: Duration,
) -> Result<(), AppError> {
    let mut map = rates.lock().unwrap_or_else(|e| e.into_inner());
    map.retain(|_, (_, at)| at.elapsed() < window);
    let (count, _) = map.entry(key).or_insert((0, Instant::now()));
    if *count >= limit {
        return Err(AppError::TooManyRequests);
    }
    *count += 1;
    Ok(())
}
