//! How far a turn of a wheel scrolls: the speed setting, the acceleration of a fast spin, and the carrying of
//! what is left over, so that slow and slowed-down turns add up rather than being lost.

use serde::Deserialize;
use std::time::{Duration, Instant};

/// One notch of an ordinary wheel, in the units high-resolution scrolling is counted in.
pub const NOTCH: i32 = 120;

/// The main wheel's settings.
#[derive(Debug, Clone, Copy, PartialEq, Eq, Deserialize)]
pub struct Wheel {
    /// From 0 to 100; 50 is the speed the wheel has by itself.
    pub speed: u8,
    pub acceleration: bool,
    /// Off: whole notches only.
    pub smooth: bool,
}

/// What to multiply a turn by: a fifth at 0, as it is at 50, five times at 100.
pub fn factor(speed: u8) -> f64 {
    5f64.powf((f64::from(speed.min(100)) - 50.0) / 50.0)
}

/// Turns slower than this, in notches a second, are never accelerated.
const SLOW: f64 = 8.0;
/// From here the gain is at its most.
const FAST: f64 = 40.0;
const MOST: f64 = 4.0;
/// After a rest this long the wheel is taken to be starting again.
const RESTED: Duration = Duration::from_millis(200);

/// How much further a wheel turning this fast goes.
fn gain(notches_a_second: f64) -> f64 {
    1.0 + (MOST - 1.0) * ((notches_a_second - SLOW) / (FAST - SLOW)).clamp(0.0, 1.0)
}

#[derive(Default)]
pub struct Scaler {
    left_over: f64,
    toward_notch: i32,
    direction: i32,
    /// Notches a second, smoothed.
    pace: f64,
    last: Option<Instant>,
}

/// What to send on: fine steps in units of a 120th of a notch, and the whole notches they make up.
#[derive(Debug, Default, Clone, Copy, PartialEq)]
pub struct Scrolled {
    pub fine: i32,
    pub notches: i32,
}

impl Scaler {
    pub fn feed(&mut self, units: i32, now: Instant, wheel: Wheel) -> Scrolled {
        // What was left of the other direction would otherwise have to be worked off first.
        if units.signum() != self.direction {
            (self.direction, self.left_over, self.toward_notch, self.pace) = (units.signum(), 0.0, 0, 0.0);
            self.last = None;
        }
        let since = self.last.replace(now).map(|last| now.saturating_duration_since(last));
        self.pace = match since.filter(|&s| s < RESTED) {
            Some(since) => {
                let this = f64::from(units.abs()) / f64::from(NOTCH) / since.as_secs_f64().max(0.004);
                (self.pace + this) / 2.0
            }
            None => 0.0,
        };
        let boost = if wheel.acceleration { gain(self.pace) } else { 1.0 };
        let exact = f64::from(units) * factor(wheel.speed) * boost + self.left_over;
        // Past the last place a float can hold exactly, so that a whole step is not missed.
        let whole = (exact + 1e-9 * exact.signum()).trunc() as i32;
        self.left_over = exact - f64::from(whole);
        self.toward_notch += whole;
        let notches = self.toward_notch / NOTCH;
        self.toward_notch -= notches * NOTCH;
        Scrolled { fine: if wheel.smooth { whole } else { notches * NOTCH }, notches }
    }
}

/// How far the thumb wheel turns for one go of its action, at the speed set. At 50, a volume step is a
/// eighteenth of a turn, a zoom step a ninth and a tab a sixth.
pub fn step(action: &str, speed: u8) -> i32 {
    let base = if action.starts_with("volume") {
        NOTCH
    } else if action.starts_with("tab") {
        3 * NOTCH
    } else {
        2 * NOTCH
    };
    ((f64::from(base) / factor(speed)).round() as i32).max(1)
}

/// Turns of the thumb wheel, counted out into goes of its action.
#[derive(Default)]
pub struct Steps {
    turned: i32,
}

/// No more than this from one report, so that a flick does not close every tab.
const MOST_AT_ONCE: i32 = 3;

impl Steps {
    pub fn feed(&mut self, units: i32, step: i32) -> u32 {
        if units.signum() != self.turned.signum() {
            self.turned = 0;
        }
        self.turned += units;
        let goes = self.turned / step;
        self.turned -= goes * step;
        goes.abs().min(MOST_AT_ONCE) as u32
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    const PLAIN: Wheel = Wheel { speed: 50, acceleration: false, smooth: true };

    fn run(wheel: Wheel, steps: usize, units: i32, apart: u64) -> (i32, i32) {
        let (mut scaler, start) = (Scaler::default(), Instant::now());
        (0..steps).fold((0, 0), |(fine, notches), i| {
            let out = scaler.feed(units, start + Duration::from_millis(apart * i as u64), wheel);
            (fine + out.fine, notches + out.notches)
        })
    }

    #[test]
    fn the_middle_of_the_slider_changes_nothing_and_the_ends_are_five_times() {
        assert_eq!((factor(50), factor(100)), (1.0, 5.0));
        assert!((factor(0) - 0.2).abs() < 1e-9);
        // The wheel of an MX Master 3 gives fifteen fine steps of eight a notch.
        assert_eq!(run(PLAIN, 15, 8, 300), (120, 1));
        assert_eq!(run(Wheel { speed: 100, ..PLAIN }, 1, 120, 300), (600, 5));
        assert_eq!(run(Wheel { speed: 0, ..PLAIN }, 15, 8, 300), (24, 0));
        assert_eq!(run(Wheel { speed: 0, ..PLAIN }, 75, 8, 300), (120, 1));
    }

    #[test]
    fn without_smooth_scrolling_only_whole_notches_are_sent() {
        let notched = Wheel { smooth: false, ..PLAIN };
        assert_eq!(run(notched, 14, 8, 300), (0, 0));
        assert_eq!(run(notched, 15, 8, 300), (120, 1));
    }

    #[test]
    fn a_fast_spin_goes_further_and_a_slow_turn_does_not() {
        let quick = Wheel { acceleration: true, ..PLAIN };
        assert_eq!(run(quick, 10, 120, 300), (1200, 10));
        let (fine, _) = run(quick, 20, 120, 10);
        assert!(fine > 20 * 120 * 3 && fine <= 20 * 120 * 4, "{fine}");
        assert_eq!(run(PLAIN, 20, 120, 10), (2400, 20));
    }

    #[test]
    fn the_thumb_wheel_acts_by_how_far_it_turns_and_sooner_at_a_higher_speed() {
        assert_eq!((step("volume_up", 50), step("zoom_in", 50), step("tab_next", 50)), (120, 240, 360));
        assert_eq!((step("volume_up", 100), step("zoom_in", 0)), (24, 1200));
        // Diverted, the wheel reports twenty at a time.
        let mut steps = Steps::default();
        let goes: u32 = (0..12).map(|_| steps.feed(20, 120)).sum();
        assert_eq!(goes, 2);
        assert_eq!(steps.feed(-20, 120), 0, "turning back starts again");
        assert_eq!(steps.feed(-2000, 120), MOST_AT_ONCE as u32);
    }

    #[test]
    fn turning_back_starts_afresh() {
        let (mut scaler, now) = (Scaler::default(), Instant::now());
        let slow = Wheel { speed: 0, ..PLAIN };
        assert_eq!(scaler.feed(8, now, slow).fine, 1);
        // The 0.6 left of the way down does not have to be undone first.
        assert_eq!(scaler.feed(-8, now, slow).fine, -1);
    }
}
