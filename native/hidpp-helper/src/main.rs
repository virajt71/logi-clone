//! Device helper for logi-clone: JSON lines in (configuration) and out (devices, ring requests).

mod actions;
mod config;
mod engine;
mod gesture;
mod hidpp;
mod keys;
mod pairing_session;
mod platform;
mod rules;
mod timing;
mod watch;

#[cfg(windows)]
use platform::focus;
use platform::{hook, inject, transport};
#[cfg(target_os = "linux")]
use platform::{spotlight, tray};

use std::io::{BufRead, Write};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{channel, RecvTimeoutError};

pub enum Message {
    Configure(config::Config),
    Hook(hook::HookEvent),
    /// Perform one action, as picked in the Actions Ring.
    Run(String),
    /// A backlight change, and the number its answer is to carry.
    Backlight(u32, hidpp::keyboard::BacklightPatch),
    /// The keys to switch off, and the number the answer is to carry.
    DisabledKeys(u32, Vec<String>),
    /// Standard F keys and the OS layout, where named, and the number the answer is to carry.
    KeyboardOption(u32, Option<bool>, Option<bool>),
    /// The unit id of a device to unpair, and the number the answer is to carry.
    Remove(u32, String),
    /// Put a mouse's own settings back: the number to answer with, its unit id and the values.
    ResetMouse(u32, String, u16, config::SmartShift),
    /// Send a device to another computer: the number to answer with, its unit id and the host.
    SwitchHost(u32, Vec<(String, u8)>),
    /// Put the cursor somewhere: the number to answer with and the place.
    Warp(u32, f64, f64),
    /// Open pairing on this receiver.
    Pair(String),
    CancelPairing,
    Paired(hidpp::pairing::Progress),
    /// Something may have been paired or connected outside the app: look for devices again soon.
    Rescan,
    /// Whether the Easy-Switch channels are wanted too.
    Refresh(bool),
    Found(Box<hidpp::HidppClient>),
    /// A scan has looked everywhere.
    Scanned,
    /// A device has sent something; the next turn of the loop reads it.
    Wake,
    /// The app has gone.
    Quit,
}

/// One device to send, and the Easy-Switch host (from 0) to send it to.
#[derive(serde::Deserialize)]
struct Move {
    unit: String,
    host: u8,
}

#[derive(serde::Deserialize)]
#[serde(tag = "type", rename_all = "lowercase")]
enum Request {
    Config {
        config: config::Config,
    },
    Run {
        action: String,
    },
    Backlight {
        id: u32,
        patch: hidpp::keyboard::BacklightPatch,
    },
    #[serde(rename = "disabled-keys")]
    DisabledKeys {
        id: u32,
        keys: Vec<String>,
    },
    #[serde(rename = "keyboard-option", rename_all = "camelCase")]
    KeyboardOption {
        id: u32,
        #[serde(default)]
        standard_f_keys: Option<bool>,
        #[serde(default)]
        os_layout: Option<bool>,
    },
    Remove {
        id: u32,
        unit: String,
    },
    Pair {
        receiver: String,
    },
    Warp {
        id: u32,
        x: f64,
        y: f64,
    },
    #[serde(rename = "switch-host")]
    SwitchHost {
        id: u32,
        moves: Vec<Move>,
    },
    #[serde(rename = "reset-mouse", rename_all = "camelCase")]
    ResetMouse {
        id: u32,
        unit: String,
        dpi: u16,
        smart_shift: config::SmartShift,
    },
    #[serde(rename = "pair-cancel")]
    PairCancel,
    Rescan,
    Refresh {
        #[serde(default)]
        hosts: bool,
    },
}

#[derive(Default)]
struct Pending {
    patch: hidpp::keyboard::BacklightPatch,
    ids: Vec<u32>,
    keys: Option<Vec<String>>,
    key_ids: Vec<u32>,
    options: Vec<(u32, Option<bool>, Option<bool>)>,
    refresh: Option<bool>,
    remove: Vec<(u32, String)>,
    reset: Vec<(u32, String, u16, config::SmartShift)>,
    switch: Vec<(u32, Vec<(String, u8)>)>,
    warp: Vec<(u32, f64, f64)>,
}

impl Pending {
    fn backlight(&mut self, id: u32, patch: hidpp::keyboard::BacklightPatch) {
        self.patch.merge(patch);
        self.ids.push(id);
    }

    fn disabled(&mut self, id: u32, keys: Vec<String>) {
        self.keys = Some(keys);
        self.key_ids.push(id);
    }
}

static STOP: AtomicBool = AtomicBool::new(false);

/// Lets an interrupted helper give the devices back before it leaves.
#[cfg(target_os = "linux")]
fn stop_on_signals() -> anyhow::Result<()> {
    use nix::sys::signal::{sigaction, SaFlags, SigAction, SigHandler, SigSet, Signal};
    extern "C" fn stop(_: std::ffi::c_int) {
        STOP.store(true, Ordering::Relaxed);
    }
    let action = SigAction::new(SigHandler::Handler(stop), SaFlags::empty(), SigSet::empty());
    for signal in [Signal::SIGINT, Signal::SIGTERM, Signal::SIGHUP] {
        // SAFETY: the handler only stores to an atomic.
        unsafe { sigaction(signal, &action)? };
    }
    Ok(())
}

#[cfg(windows)]
fn stop_on_signals() -> anyhow::Result<()> {
    use windows_sys::Win32::System::Console::SetConsoleCtrlHandler;
    unsafe extern "system" fn stop(_: u32) -> i32 {
        STOP.store(true, Ordering::Relaxed);
        1
    }
    // SAFETY: the handler only stores to an atomic.
    if unsafe { SetConsoleCtrlHandler(Some(stop), 1) } == 0 {
        log::warn!("[main] no console to listen to: {}", std::io::Error::last_os_error());
    }
    Ok(())
}

struct Stderr;
impl log::Log for Stderr {
    fn enabled(&self, _: &log::Metadata) -> bool {
        true
    }
    fn log(&self, record: &log::Record) {
        let _ = writeln!(std::io::stderr(), "{} {}", record.level(), record.args());
    }
    fn flush(&self) {}
}

/// False when nobody is reading any more.
fn say(value: serde_json::Value) -> bool {
    let mut out = std::io::stdout().lock();
    writeln!(out, "{value}").and_then(|()| out.flush()).is_ok()
}

fn main() -> anyhow::Result<()> {
    timing::start();
    let _ = log::set_logger(&Stderr);
    // The tray is a process of its own, so that it stays while the device side restarts.
    #[cfg(target_os = "linux")]
    let mut args = std::env::args().skip(1);
    #[cfg(target_os = "linux")]
    match args.next().as_deref() {
        Some("--tray") => return tray::run(args.next().unwrap_or_default()),
        Some("--spotlight") => return spotlight::run(),
        _ => {}
    }
    log::set_max_level(if std::env::var_os("HIDPP_DEBUG").is_some() {
        log::LevelFilter::Debug
    } else {
        log::LevelFilter::Info
    });
    let (tx, rx) = channel();
    let mut engine = engine::Engine::new(tx.clone())?;

    if std::env::args().any(|a| a == "--probe") {
        engine.scan_now()?;
        say(serde_json::json!(engine.probe_report()));
        return Ok(());
    }

    stop_on_signals()?;

    let pairing_events = tx.clone();
    std::thread::spawn(move || {
        for line in std::io::stdin().lock().lines() {
            let Ok(line) = line else { break };
            match serde_json::from_str::<Request>(&line) {
                Ok(Request::Config { config }) => {
                    let _ = tx.send(Message::Configure(config));
                }
                Ok(Request::Run { action }) => {
                    let _ = tx.send(Message::Run(action));
                }
                Ok(Request::Backlight { id, patch }) => {
                    let _ = tx.send(Message::Backlight(id, patch));
                }
                Ok(Request::DisabledKeys { id, keys }) => {
                    let _ = tx.send(Message::DisabledKeys(id, keys));
                }
                Ok(Request::KeyboardOption { id, standard_f_keys, os_layout }) => {
                    let _ = tx.send(Message::KeyboardOption(id, standard_f_keys, os_layout));
                }
                Ok(Request::Remove { id, unit }) => {
                    let _ = tx.send(Message::Remove(id, unit));
                }
                Ok(Request::ResetMouse { id, unit, dpi, smart_shift }) => {
                    let _ = tx.send(Message::ResetMouse(id, unit, dpi, smart_shift));
                }
                Ok(Request::SwitchHost { id, moves }) => {
                    let _ = tx.send(Message::SwitchHost(id, moves.into_iter().map(|m| (m.unit, m.host)).collect()));
                }
                Ok(Request::Warp { id, x, y }) => {
                    let _ = tx.send(Message::Warp(id, x, y));
                }
                Ok(Request::Pair { receiver }) => {
                    let _ = tx.send(Message::Pair(receiver));
                }
                Ok(Request::PairCancel) => {
                    let _ = tx.send(Message::CancelPairing);
                }
                Ok(Request::Rescan) => {
                    let _ = tx.send(Message::Rescan);
                }
                Ok(Request::Refresh { hosts }) => {
                    let _ = tx.send(Message::Refresh(hosts));
                }
                Err(e) => log::warn!("[main] ignored a message: {e}"),
            }
        }
        let _ = tx.send(Message::Quit);
    });

    let mut pairing = pairing_session::Pairing::new(pairing_events);
    #[cfg(windows)]
    let mut focus = focus::Watcher::default();
    // Leaving the loop drops the engine, which releases the grab and the diverted buttons.
    while !STOP.load(Ordering::Relaxed) {
        let wait = engine.next_wait();
        let mut next = match rx.recv_timeout(wait) {
            Ok(message) => Some(message),
            Err(RecvTimeoutError::Timeout) => None,
            Err(RecvTimeoutError::Disconnected) => break,
        };
        let mut ring = false;
        // Several waiting changes are written once, as the last of them leaves things.
        let mut pending = Pending::default();
        while let Some(message) = next {
            match message {
                Message::Configure(config) => engine.configure(config),
                Message::Hook(event) => ring |= engine.on_hook(event),
                Message::Run(action) => {
                    if engine.run(&action, None) {
                        ring = true;
                        engine.ring_from = None;
                    }
                }
                Message::Backlight(id, patch) => pending.backlight(id, patch),
                Message::DisabledKeys(id, keys) => pending.disabled(id, keys),
                Message::KeyboardOption(id, fn_keys, layout) => pending.options.push((id, fn_keys, layout)),
                Message::Remove(id, unit) => pending.remove.push((id, unit)),
                Message::ResetMouse(id, unit, dpi, smart_shift) => pending.reset.push((id, unit, dpi, smart_shift)),
                Message::SwitchHost(id, moves) => pending.switch.push((id, moves)),
                Message::Warp(id, x, y) => pending.warp.push((id, x, y)),
                Message::Pair(receiver) => pairing.start(&receiver),
                Message::CancelPairing => pairing.cancel(),
                Message::Paired(progress) => {
                    if matches!(progress, hidpp::pairing::Progress::Success { .. }) {
                        engine.rescan_soon();
                    }
                    if !say(serde_json::json!({ "type": "pairing", "pairing": progress })) {
                        return Ok(());
                    }
                }
                Message::Rescan => engine.rescan_soon(),
                Message::Refresh(hosts) => pending.refresh = Some(hosts || pending.refresh == Some(true)),
                Message::Found(device) => engine.add(*device),
                Message::Scanned => engine.scan_finished(),
                Message::Wake => engine.woken(),
                Message::Quit => return Ok(()),
            }
            next = rx.try_recv().ok();
        }
        let mut answers = Vec::new();
        let mut answer = |kind: &str, ids: Vec<u32>, result: Result<(), String>| {
            let error = result.err();
            answers.extend(ids.into_iter().map(|id| serde_json::json!({ "type": kind, "id": id, "error": error })));
        };
        if let Some(keys) = pending.keys {
            answer("disabled-keys", pending.key_ids, engine.set_disabled(keys));
        }
        for (id, fn_keys, layout) in pending.options {
            answer("keyboard-option", vec![id], engine.set_keyboard_option(fn_keys, layout));
        }
        if !pending.ids.is_empty() {
            answer("backlight", pending.ids, engine.set_backlight(&pending.patch));
        }
        for (id, unit, dpi, smart_shift) in pending.reset {
            answer("reset-mouse", vec![id], engine.reset_mouse(&unit, dpi, smart_shift));
        }
        for (id, x, y) in pending.warp {
            answer("warp", vec![id], engine.place_pointer(x, y));
        }
        // Last, so that what was changed with it is written while the device is still here.
        for (id, unit) in pending.remove {
            answer("remove", vec![id], engine.remove(&unit));
        }
        for (id, moves) in pending.switch {
            let (moved, error) = engine.switch_hosts(&moves);
            answers.push(serde_json::json!({ "type": "switch-host", "id": id, "error": error, "moved": moved }));
        }
        // Reading comes after writing, so that it never holds a change up.
        if let Some(hosts) = pending.refresh {
            engine.refresh(hosts);
        }
        ring |= engine.tick();
        // On Linux the app asks KWin for this itself.
        #[cfg(windows)]
        if let Some(program) = focus.changed() {
            if !say(serde_json::json!({ "type": "focus", "ids": [program] })) {
                break;
            }
        }
        if ring && !say(serde_json::json!({ "type": "ring", "source": engine.ring_from.take() })) {
            break;
        }
        let spotlight = engine.take_spotlight().into_iter();
        if !spotlight
            .map(|(down, source)| serde_json::json!({ "type": "spotlight", "down": down, "source": source }))
            .all(&say)
        {
            break;
        }
        if let Some(receivers) = engine.changed_receivers() {
            if !say(serde_json::json!({ "type": "receivers", "receivers": receivers })) {
                break;
            }
        }
        if let Some(devices) = engine.changed_report() {
            if !say(serde_json::json!({ "type": "devices", "devices": devices })) {
                break;
            }
        }
        // After the state, so that whoever asked sees what the keyboard now has.
        if !answers.into_iter().all(&say) {
            break;
        }
    }
    Ok(())
}
