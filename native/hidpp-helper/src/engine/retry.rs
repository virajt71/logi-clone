//! How long to wait before trying something again.

use std::time::{Duration, Instant};

const RETRIES: [u64; 4] = [1, 3, 9, 27];
const FIRST_REOPEN: Duration = Duration::from_secs(2);
const LAST_REOPEN: Duration = Duration::from_secs(60);

/// A setting that did not take: tried again after 1, 3, 9 and 27 seconds, then left.
#[derive(Default)]
pub struct Retry {
    tried: usize,
    gave_up: bool,
}

impl Retry {
    /// How long until the next try, or None when there are no more.
    pub fn next(&mut self) -> Option<Duration> {
        let wait = RETRIES.get(self.tried).map(|&s| Duration::from_secs(s));
        match wait {
            Some(_) => self.tried += 1,
            None => self.gave_up = true,
        }
        wait
    }

    pub fn gave_up(&self) -> bool {
        self.gave_up
    }
}

/// A device that stopped answering: its node is opened again after 2 seconds, then twice as long each time,
/// up to a minute.
pub struct Reopen {
    at: Instant,
    wait: Duration,
    pub tries: u32,
}

impl Reopen {
    pub fn new(now: Instant) -> Self {
        Reopen { at: now + FIRST_REOPEN, wait: FIRST_REOPEN, tries: 0 }
    }

    /// Whether it is time to try; saying yes sets the time of the try after.
    pub fn due(&mut self, now: Instant) -> bool {
        if now < self.at {
            return false;
        }
        self.tries += 1;
        self.wait = (self.wait * 2).min(LAST_REOPEN);
        self.at = now + self.wait;
        true
    }

    /// The device has been heard of: try at once.
    pub fn hurry(&mut self, now: Instant) {
        self.at = now;
    }
}
