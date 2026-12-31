//! A made-up HID++ 2.0 device for tests: it has the features it is told to, and can be slow or silent.

use super::port::Port;
use anyhow::{anyhow, Result};
use std::collections::{HashMap, VecDeque};
use std::sync::{Arc, Mutex};
use std::time::{Duration, Instant};

#[derive(Default)]
pub struct State {
    /// Feature ids, in the order of their indices, which start at 1.
    pub features: Vec<u16>,
    /// The reply to (feature id, function). Anything not listed is answered with zeros.
    pub replies: HashMap<(u16, u8), Vec<u8>>,
    /// Refuse (feature id, function) with this code.
    pub refuse: HashMap<(u16, u8), u8>,
    /// How long each answer takes.
    pub delay: Duration,
    /// Nothing at all is answered.
    pub silent: bool,
    /// The node is gone: every read and write fails.
    pub gone: bool,
    /// Every request written, as (feature id, function, parameters).
    pub asked: Vec<(u16, u8, Vec<u8>)>,
    /// When each of them was written.
    pub at: Vec<Instant>,
    /// After this (feature id, function) nothing more is answered: the device has gone elsewhere.
    pub leaves_on: Option<(u16, u8)>,
    /// Each answer comes a second time, late: ahead of the answer to the next request.
    pub repeats: bool,
    last: Option<Vec<u8>>,
    pending: VecDeque<(Instant, Vec<u8>)>,
}

#[derive(Clone, Default)]
pub struct Fake(pub Arc<Mutex<State>>);

fn long(bytes: &[u8]) -> Vec<u8> {
    let mut out = bytes.to_vec();
    out.resize(20, 0);
    out
}

impl Fake {
    pub fn new(features: &[u16]) -> Fake {
        let fake = Fake::default();
        fake.state().features = features.to_vec();
        fake
    }

    pub fn state(&self) -> std::sync::MutexGuard<'_, State> {
        self.0.lock().unwrap_or_else(std::sync::PoisonError::into_inner)
    }

    /// How often (feature id, function) has been asked.
    pub fn count(&self, feature: u16, function: u8) -> usize {
        self.state().asked.iter().filter(|(f, n, _)| *f == feature && *n == function).count()
    }

    /// When (feature id, function) was first asked.
    pub fn first(&self, feature: u16, function: u8) -> Option<Instant> {
        let state = self.state();
        let at = state.asked.iter().position(|(f, n, _)| *f == feature && *n == function)?;
        state.at.get(at).copied()
    }

    /// Sends a report by itself, as a button press does.
    pub fn send(&self, bytes: &[u8]) {
        self.state().pending.push_back((Instant::now(), long(bytes)));
    }
}

impl Port for Fake {
    fn write(&self, m: &[u8]) -> Result<()> {
        let mut state = self.state();
        if state.gone {
            return Err(anyhow!("gone"));
        }
        let (idx, index, fsw) = (m[1], m[2], m[3]);
        let function = fsw >> 4;
        let params = m[4..].to_vec();
        let feature = match index {
            0 => 0,
            n => state.features.get(usize::from(n) - 1).copied().unwrap_or(0xFFFF),
        };
        state.asked.push((feature, function, params.clone()));
        state.at.push(Instant::now());
        if state.leaves_on == Some((feature, function)) {
            state.silent = true;
        }
        if state.silent {
            return Ok(());
        }
        let reply = if let Some(&code) = state.refuse.get(&(feature, function)) {
            long(&[0x11, idx, 0xFF, index, fsw, code])
        } else {
            let data = if let Some(data) = state.replies.get(&(feature, function)) {
                data.clone()
            } else if feature == 0 && function == 0 {
                let wanted = u16::from_be_bytes([params[0], params[1]]);
                vec![state.features.iter().position(|&f| f == wanted).map_or(0, |at| at as u8 + 1)]
            } else {
                Vec::new()
            };
            let mut out = vec![0x11, idx, index, fsw];
            out.extend(data);
            long(&out)
        };
        let ready = Instant::now() + state.delay;
        if state.repeats {
            if let Some(late) = state.last.replace(reply.clone()) {
                state.pending.push_back((ready, late));
            }
        }
        state.pending.push_back((ready, reply));
        Ok(())
    }

    fn read(&self, timeout_ms: i32) -> Result<Option<Vec<u8>>> {
        let deadline = Instant::now() + Duration::from_millis(timeout_ms.max(0) as u64);
        loop {
            {
                let mut state = self.state();
                if state.gone {
                    return Err(anyhow!("gone"));
                }
                if state.pending.front().is_some_and(|(ready, _)| *ready <= Instant::now()) {
                    return Ok(state.pending.pop_front().map(|(_, bytes)| bytes));
                }
            }
            if Instant::now() >= deadline {
                return Ok(None);
            }
            std::thread::sleep(Duration::from_millis(1));
        }
    }
}
