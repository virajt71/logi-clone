//! Turns movement while a button is held into one of four directions, or a click.

const THRESHOLD: i32 = 50;
const CROSS_LIMIT: i32 = 40;

#[derive(Debug, Clone, Copy, PartialEq)]
pub enum Direction {
    Left,
    Right,
    Up,
    Down,
}

#[derive(Default)]
pub struct Gesture {
    dx: i32,
    dy: i32,
    fired: bool,
}

impl Gesture {
    /// The direction, the first time the movement is clearly one.
    pub fn motion(&mut self, dx: i32, dy: i32) -> Option<Direction> {
        self.dx += dx;
        self.dy += dy;
        let (ax, ay) = (self.dx.abs(), self.dy.abs());
        let dominant = ax.max(ay);
        let cross = CROSS_LIMIT.max(dominant * 35 / 100);
        if self.fired || dominant < THRESHOLD || ax.min(ay) > cross {
            return None;
        }
        self.fired = true;
        Some(match (ax > ay, self.dx > 0, self.dy > 0) {
            (true, true, _) => Direction::Right,
            (true, false, _) => Direction::Left,
            (false, _, true) => Direction::Down,
            (false, _, false) => Direction::Up,
        })
    }

    /// Releasing without having moved anywhere is a click.
    pub fn is_click(&self) -> bool {
        !self.fired
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn fires_once_in_the_dominant_direction() {
        let mut g = Gesture::default();
        assert_eq!(g.motion(-30, 2), None);
        assert_eq!(g.motion(-30, 2), Some(Direction::Left));
        assert_eq!(g.motion(-90, 0), None);
        assert!(!g.is_click());
    }

    #[test]
    fn a_still_press_is_a_click() {
        let mut g = Gesture::default();
        g.motion(3, -4);
        assert!(g.is_click());
    }
}
