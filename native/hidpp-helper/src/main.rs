//! Device helper for logi-clone: JSON lines in (configuration) and out (devices, ring requests).

mod actions;
mod config;
mod engine;
mod gesture;
mod hidpp;
mod hook;
mod inject;
mod tray;

use std::io::{BufRead, Write};
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::mpsc::{channel, RecvTimeoutError};
use std::time::Duration;

pub enum Message {
    Configure(config::Config),
    Hook(hook::HookEvent),
    Found(Vec<hidpp::HidppClient>),
    /// The app has gone.
    Quit,
}

#[derive(serde::Deserialize)]
#[serde(tag = "type", rename_all = "lowercase")]
enum Request {
    Config { config: config::Config },
}

static STOP: AtomicBool = AtomicBool::new(false);

extern "C" fn stop(_: std::ffi::c_int) {
    STOP.store(true, Ordering::Relaxed);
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
    let _ = log::set_logger(&Stderr);
    // The tray is a process of its own, so that it stays while the device side restarts.
    let mut args = std::env::args().skip(1);
    if args.next().as_deref() == Some("--tray") {
        return tray::run(args.next().unwrap_or_default());
    }
    log::set_max_level(if std::env::var_os("HIDPP_DEBUG").is_some() { log::LevelFilter::Debug } else { log::LevelFilter::Info });
    let (tx, rx) = channel();
    let mut engine = engine::Engine::new(tx.clone())?;

    if std::env::args().any(|a| a == "--probe") {
        engine.scan_now()?;
        say(serde_json::json!(engine.probe_report()));
        return Ok(());
    }

    use nix::sys::signal::{sigaction, SaFlags, SigAction, SigHandler, SigSet, Signal};
    let action = SigAction::new(SigHandler::Handler(stop), SaFlags::empty(), SigSet::empty());
    for signal in [Signal::SIGINT, Signal::SIGTERM, Signal::SIGHUP] {
        // SAFETY: the handler only stores to an atomic.
        unsafe { sigaction(signal, &action)? };
    }

    std::thread::spawn(move || {
        for line in std::io::stdin().lock().lines() {
            let Ok(line) = line else { break };
            match serde_json::from_str::<Request>(&line) {
                Ok(Request::Config { config }) => {
                    let _ = tx.send(Message::Configure(config));
                }
                Err(e) => log::warn!("[main] ignored a message: {e}"),
            }
        }
        let _ = tx.send(Message::Quit);
    });

    // Leaving the loop drops the engine, which releases the grab and the diverted buttons.
    while !STOP.load(Ordering::Relaxed) {
        let wait = Duration::from_millis(if engine.has_devices() { 8 } else { 250 });
        let mut next = match rx.recv_timeout(wait) {
            Ok(message) => Some(message),
            Err(RecvTimeoutError::Timeout) => None,
            Err(RecvTimeoutError::Disconnected) => break,
        };
        let mut ring = false;
        while let Some(message) = next {
            match message {
                Message::Configure(config) => engine.configure(config),
                Message::Hook(event) => ring |= engine.on_hook(event),
                Message::Found(devices) => engine.add(devices),
                Message::Quit => return Ok(()),
            }
            next = rx.try_recv().ok();
        }
        ring |= engine.tick();
        if ring && !say(serde_json::json!({ "type": "ring" })) {
            break;
        }
        if let Some(devices) = engine.changed_report() {
            if !say(serde_json::json!({ "type": "devices", "devices": devices })) {
                break;
            }
        }
    }
    Ok(())
}
