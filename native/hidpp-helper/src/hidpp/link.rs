//! A receiver reports a radio link dropping even when it is back a moment later. Acting on that at once
//! makes the device come and go on screen, so a drop counts only once it has lasted.

use std::time::{Duration, Instant};

/// Drops seen in use were back within a third of a second.
pub const GRACE: Duration = Duration::from_secs(1);

#[derive(Default)]
pub struct Link {
    down: Option<Instant>,
}

impl Link {
    pub fn dropped(&mut self, now: Instant) {
        // A second notice does not start the wait again.
        self.down.get_or_insert(now);
    }

    /// The link is up. How long it was down, if a drop was still being waited out.
    pub fn restored(&mut self, now: Instant) -> Option<Duration> {
        self.down.take().map(|since| now.saturating_duration_since(since))
    }

    /// A drop is being waited out.
    pub fn is_down(&self) -> bool {
        self.down.is_some()
    }

    /// True once, when a drop has lasted long enough to be believed.
    pub fn expired(&mut self, now: Instant) -> bool {
        let gone = self.down.is_some_and(|since| now.saturating_duration_since(since) >= GRACE);
        if gone {
            self.down = None;
        }
        gone
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_short_drop_is_never_believed() {
        let (mut link, start) = (Link::default(), Instant::now());
        link.dropped(start);
        assert!(link.is_down());
        assert!(!link.expired(start + Duration::from_millis(300)));
        assert_eq!(link.restored(start + Duration::from_millis(309)), Some(Duration::from_millis(309)));
        assert!(!link.expired(start + GRACE * 2));
    }

    #[test]
    fn a_lasting_drop_is_believed_once() {
        let (mut link, start) = (Link::default(), Instant::now());
        link.dropped(start);
        link.dropped(start + Duration::from_millis(900));
        assert!(link.expired(start + GRACE));
        assert!(!link.expired(start + GRACE * 2));
        assert_eq!(link.restored(start + GRACE * 2), None);
    }
}
