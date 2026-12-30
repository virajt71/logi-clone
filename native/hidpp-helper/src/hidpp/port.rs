//! The raw node HID++ travels on, apart from the device so that it can be faked, recorded and played back.

use anyhow::Result;

pub trait Port {
    fn write(&self, message: &[u8]) -> Result<()>;
    /// The next report, or None when none came in time. An error means the node has gone.
    fn read(&self, timeout_ms: i32) -> Result<Option<Vec<u8>>>;
}

impl Port for crate::transport::Device {
    fn write(&self, message: &[u8]) -> Result<()> {
        crate::transport::Device::write(self, message)?;
        Ok(())
    }

    fn read(&self, timeout_ms: i32) -> Result<Option<Vec<u8>>> {
        let mut buf = [0u8; 64];
        let n = self.read_timeout(&mut buf, timeout_ms)?;
        Ok((n > 0).then(|| buf[..n].to_vec()))
    }
}

/// Writes what passes through to a file, one report a line: "> " written, "< " read. Turned on with
/// `HIDPP_RECORD`. The file holds serial numbers and computer names: remove them before sharing it.
pub struct Recorder {
    inner: Box<dyn Port + Send>,
    file: std::sync::Mutex<std::fs::File>,
}

impl Recorder {
    #[cfg(test)]
    pub fn new(inner: Box<dyn Port + Send>, path: &std::path::Path) -> std::io::Result<Recorder> {
        let file = std::fs::OpenOptions::new().create(true).append(true).open(path)?;
        Ok(Recorder { inner, file: std::sync::Mutex::new(file) })
    }

    fn note(&self, mark: char, bytes: &[u8]) {
        use std::io::Write;
        let hex: Vec<String> = bytes.iter().map(|b| format!("{b:02x}")).collect();
        let mut file = self.file.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
        let _ = writeln!(file, "{mark} {}", hex.join(" "));
    }
}

impl Port for Recorder {
    fn write(&self, message: &[u8]) -> Result<()> {
        self.note('>', message);
        self.inner.write(message)
    }

    fn read(&self, timeout_ms: i32) -> Result<Option<Vec<u8>>> {
        let got = self.inner.read(timeout_ms)?;
        if let Some(bytes) = &got {
            self.note('<', bytes);
        }
        Ok(got)
    }
}

/// A node as it is opened: recorded where `HIDPP_RECORD` names a file.
pub fn open(device: crate::transport::Device) -> Box<dyn Port + Send> {
    let Some(path) = std::env::var_os("HIDPP_RECORD") else { return Box::new(device) };
    // The device is wanted even if the file cannot be written.
    match std::fs::OpenOptions::new().create(true).append(true).open(&path) {
        Ok(file) => Box::new(Recorder { inner: Box::new(device), file: std::sync::Mutex::new(file) }),
        Err(e) => {
            log::warn!("[HID++] cannot record to {path:?}: {e}");
            Box::new(device)
        }
    }
}

/// Answers from a recorded file. A request is matched whatever its software id, which the answer is then given.
#[cfg(test)]
pub struct Replay {
    /// Each request without its software id, and what came after it, in the order recorded.
    exchanges: Vec<(Vec<u8>, Vec<Vec<u8>>)>,
    used: std::sync::Mutex<std::collections::HashSet<usize>>,
    pending: std::sync::Mutex<std::collections::VecDeque<Vec<u8>>>,
}

#[cfg(test)]
impl Replay {
    fn key(message: &[u8]) -> Vec<u8> {
        let mut key = message.to_vec();
        if let Some(function) = key.get_mut(3) {
            *function &= 0xF0;
        }
        key
    }

    pub fn parse(trace: &str) -> Replay {
        let mut exchanges: Vec<(Vec<u8>, Vec<Vec<u8>>)> = Vec::new();
        for line in trace.lines() {
            let Some((mark, hex)) = line.split_once(' ') else { continue };
            let bytes: Vec<u8> = hex.split_whitespace().filter_map(|b| u8::from_str_radix(b, 16).ok()).collect();
            match (mark, exchanges.last_mut()) {
                (">", _) => exchanges.push((Self::key(&bytes), Vec::new())),
                ("<", Some((_, answers))) => answers.push(bytes),
                _ => {}
            }
        }
        Replay { exchanges, used: Default::default(), pending: Default::default() }
    }
}

#[cfg(test)]
impl Port for Replay {
    fn write(&self, message: &[u8]) -> Result<()> {
        let key = Self::key(message);
        let mut used = self.used.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
        let matching = || self.exchanges.iter().enumerate().filter(|(_, (k, _))| *k == key);
        // The next one not played yet, else the last again.
        let Some((at, (_, answers))) = matching().find(|(i, _)| !used.contains(i)).or_else(|| matching().next_back())
        else {
            return Ok(());
        };
        used.insert(at);
        let mut pending = self.pending.lock().unwrap_or_else(std::sync::PoisonError::into_inner);
        for answer in answers {
            let mut answer = answer.clone();
            // An answer carries the request's software id, after an error marker if there is one.
            let at = if matches!(answer.get(2), Some(0x8F | 0xFF)) { 4 } else { 3 };
            if let (Some(byte), Some(&sent)) = (answer.get_mut(at), message.get(3)) {
                *byte = (*byte & 0xF0) | (sent & 0x0F);
            }
            pending.push_back(answer);
        }
        Ok(())
    }

    fn read(&self, _: i32) -> Result<Option<Vec<u8>>> {
        Ok(self.pending.lock().unwrap_or_else(std::sync::PoisonError::into_inner).pop_front())
    }
}
