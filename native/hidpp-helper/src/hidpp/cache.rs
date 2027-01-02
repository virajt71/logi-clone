//! What each device was found to have, kept between starts. Reading it all again takes dozens of requests, one
//! at a time: over a receiver that is most of the wait before a keyboard shows. A saved reading is only ever
//! believed after the device has confirmed it is the same one (`HidppClient::restore`).

use super::device::Profile;
use serde::{Deserialize, Serialize};
use std::collections::HashMap;
use std::path::{Path, PathBuf};

#[derive(Serialize, Deserialize)]
struct Saved {
    /// Which build wrote this: a later one may read more of a device than it did.
    stamp: String,
    devices: HashMap<String, Profile>,
}

/// A device by where it is found: the product id of its receiver, or its own, and its slot there.
pub fn key(product: u16, dev_idx: u8) -> String {
    format!("{product:04x}:{dev_idx}")
}

/// Nothing at all for a file that is missing, damaged, from another build or saying what cannot be.
pub fn load(path: &Path, stamp: &str) -> HashMap<String, Profile> {
    let saved = std::fs::read(path).ok().and_then(|bytes| serde_json::from_slice::<Saved>(&bytes).ok());
    let mut devices = saved.filter(|s| s.stamp == stamp).map(|s| s.devices).unwrap_or_default();
    devices.retain(|_, profile| profile.distinct());
    devices
}

pub fn save(path: &Path, stamp: &str, devices: &HashMap<String, Profile>) -> std::io::Result<()> {
    let saved = Saved { stamp: stamp.to_string(), devices: devices.clone() };
    if let Some(folder) = path.parent() {
        std::fs::create_dir_all(folder)?;
    }
    // Written aside and renamed, so that a stop part way leaves the old one.
    let aside = path.with_extension("new");
    std::fs::write(&aside, serde_json::to_vec(&saved)?)?;
    std::fs::rename(aside, path)
}

/// The file in the user's cache folder, or None where the system names none.
pub fn path() -> Option<PathBuf> {
    let set = |name: &str| std::env::var_os(name).map(PathBuf::from).filter(|p| p.is_absolute());
    let folder = if cfg!(windows) {
        set("LOCALAPPDATA")?.join("Tactile")
    } else if cfg!(target_os = "macos") {
        set("HOME")?.join("Library/Caches/Tactile")
    } else {
        set("XDG_CACHE_HOME").or_else(|| Some(set("HOME")?.join(".cache")))?.join("tactile")
    };
    Some(folder.join("devices.json"))
}

/// Differs between builds, the version number not being raised for each.
pub fn stamp() -> String {
    let built = std::env::current_exe().and_then(std::fs::metadata).and_then(|m| Ok((m.len(), m.modified()?)));
    match built {
        Ok((len, at)) => format!("{len}-{:?}", at.duration_since(std::time::UNIX_EPOCH).unwrap_or_default()),
        Err(_) => env!("CARGO_PKG_VERSION").to_string(),
    }
}
