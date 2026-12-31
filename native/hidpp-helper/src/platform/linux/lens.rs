//! Keeps a fresh picture of the part of the screen under the Spotlight lens. KWin gives it only to programs that a
//! desktop entry names, so the package installs one for this helper. A picture is held in memory until the next
//! replaces it, and none is taken while the lens is not shown.

use std::collections::HashMap;
use std::fs::File;
use std::io::{Read, Write};
use std::os::fd::{AsFd, OwnedFd};
use std::sync::mpsc::{channel, Receiver, RecvTimeoutError, Sender};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

use anyhow::{Context, Result};
use zbus::zvariant::{Fd, OwnedValue, Value};

/// Video under the lens keeps moving at about this pace.
const EVERY: Duration = Duration::from_millis(33);

/// A square of the desktop: its left, its top and the length of its sides.
pub type Source = (i32, i32, u32);

pub struct Picture {
    pub width: u32,
    pub height: u32,
    pub bgra: Vec<u8>,
}

/// The latest picture, and a number that rises with each.
pub type Latest = (u64, Option<Arc<Picture>>);

/// Takes pictures on a thread of its own, so that asking KWin never holds up the drawing.
pub struct Lens {
    ask: Sender<Option<Source>>,
    latest: Arc<Mutex<Latest>>,
    /// Readable when there is a new picture.
    woken: File,
}

impl Lens {
    pub fn start() -> Result<Lens> {
        let (ask, asked) = channel();
        let latest = Arc::new(Mutex::new((0, None)));
        let (read, write) = nix::unistd::pipe()?;
        let shared = latest.clone();
        std::thread::Builder::new().name("lens".into()).spawn(move || take(&asked, &shared, File::from(write)))?;
        Ok(Lens { ask, latest, woken: File::from(read) })
    }

    /// What to take pictures of from now on, or nothing.
    pub fn look_at(&self, source: Option<Source>) {
        let _ = self.ask.send(source);
    }

    pub fn latest(&self) -> Latest {
        self.latest.lock().unwrap_or_else(std::sync::PoisonError::into_inner).clone()
    }

    pub fn wake(&self) -> std::os::fd::BorrowedFd<'_> {
        self.woken.as_fd()
    }

    /// Empties the wake pipe; the picture itself is in `latest`.
    pub fn woken(&mut self) {
        let _ = self.woken.read(&mut [0; 64]);
    }
}

fn take(asked: &Receiver<Option<Source>>, latest: &Mutex<Latest>, mut wake: File) {
    let store = |picture| {
        let mut latest = latest.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
        *latest = (latest.0 + 1, picture);
    };
    let connection = match zbus::blocking::Connection::session() {
        Ok(connection) => connection,
        Err(e) => return log::warn!("[spotlight] no session bus: {e}"),
    };
    let mut told = false;
    while let Ok(mut wanted) = asked.recv() {
        while let Some(source) = asked.try_iter().last().unwrap_or(wanted) {
            let began = Instant::now();
            match capture(&connection, source) {
                Ok(picture) => {
                    store(Some(Arc::new(picture)));
                    let _ = wake.write_all(&[0]);
                }
                // Once, as it would repeat thirty times a second.
                Err(e) if !told => {
                    told = true;
                    log::warn!("[spotlight] KWin gave no picture of the screen: {e:#}");
                }
                Err(_) => {}
            }
            wanted = match asked.recv_timeout(EVERY.saturating_sub(began.elapsed())) {
                Ok(next) => next,
                Err(RecvTimeoutError::Timeout) => Some(source),
                Err(RecvTimeoutError::Disconnected) => return,
            };
        }
        // Nothing of the screen is kept once the lens is gone.
        store(None);
    }
}

fn capture(connection: &zbus::blocking::Connection, (x, y, side): Source) -> Result<Picture> {
    let (read, write): (OwnedFd, OwnedFd) = nix::unistd::pipe()?;
    let options: HashMap<&str, Value<'_>> =
        HashMap::from([("include-cursor", Value::from(false)), ("native-resolution", Value::from(true))]);
    std::thread::scope(|scope| {
        // Read while KWin writes: a picture is more than a pipe holds.
        let reader = scope.spawn(move || {
            let mut bytes = Vec::new();
            File::from(read).read_to_end(&mut bytes).map(|_| bytes)
        });
        let reply = connection.call_method(
            Some("org.kde.KWin"),
            "/org/kde/KWin/ScreenShot2",
            Some("org.kde.KWin.ScreenShot2"),
            "CaptureArea",
            &(x, y, side, side, options, Fd::from(write.as_fd())),
        );
        drop(write);
        let about: HashMap<String, OwnedValue> = reply?.body().deserialize()?;
        let bytes = reader.join().ok().context("reading the picture failed")??;
        let number =
            |name: &str| -> Result<u32> { Ok(u32::try_from(about.get(name).with_context(|| format!("no {name}"))?)?) };
        picture(&bytes, number("width")?, number("height")?, number("stride")?, number("format")?)
            .context("a picture that cannot be read")
    })
}

/// KWin names the layout by Qt's image formats: 4 to 6 are blue first, 16 to 18 red first.
fn picture(bytes: &[u8], width: u32, height: u32, stride: u32, format: u32) -> Option<Picture> {
    let order = match format {
        4..=6 => [0, 1, 2],
        16..=18 => [2, 1, 0],
        _ => return None,
    };
    let (row, stride) = (width as usize * 4, stride as usize);
    let mut bgra = Vec::with_capacity(row * height as usize);
    for y in 0..height as usize {
        for pixel in bytes.get(y * stride..y * stride + row)?.as_chunks::<4>().0 {
            bgra.extend_from_slice(&[pixel[order[0]], pixel[order[1]], pixel[order[2]], 255]);
        }
    }
    (width > 0 && height > 0).then_some(Picture { width, height, bgra })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn a_picture_is_turned_into_the_order_the_screen_takes() {
        // Two pixels a row and four bytes of padding after them.
        let rows = [1, 2, 3, 9, 4, 5, 6, 9, 0, 0, 0, 0, 7, 8, 9, 9, 10, 11, 12, 9, 0, 0, 0, 0];
        let red_first = picture(&rows, 2, 2, 12, 16).unwrap();
        assert_eq!(red_first.bgra, [3, 2, 1, 255, 6, 5, 4, 255, 9, 8, 7, 255, 12, 11, 10, 255]);
        let blue_first = picture(&rows, 2, 2, 12, 6).unwrap();
        assert_eq!(blue_first.bgra, [1, 2, 3, 255, 4, 5, 6, 255, 7, 8, 9, 255, 10, 11, 12, 255]);
        assert!(picture(&rows, 2, 3, 12, 6).is_none(), "cut short");
        assert!(picture(&rows, 2, 2, 12, 99).is_none(), "a format not known");
    }
}
