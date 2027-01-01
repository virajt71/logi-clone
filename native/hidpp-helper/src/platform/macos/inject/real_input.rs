//! Layer 4 of the macOS audit: a few harmless events are really sent, and caught by a tap that swallows them, so
//! that no application sees them. Only run by hand (`AUDIT_REAL=<file> cargo test -- --ignored real_input`), and
//! only with Accessibility allowed. Nothing is sent unless the tap is shown to catch and swallow.

use super::*;
use std::sync::Mutex;

#[link(name = "ApplicationServices", kind = "framework")]
extern "C" {
    fn AXIsProcessTrusted() -> bool;
    fn CGEventTapCreate(
        tap: u32,
        place: u32,
        options: u32,
        events: u64,
        callback: unsafe extern "C" fn(Ref, u32, Ref, Ref) -> Ref,
        data: Ref,
    ) -> Ref;
    fn CGEventGetIntegerValueField(event: Ref, field: u32) -> i64;
    fn CGEventGetFlags(event: Ref) -> u64;
}

#[link(name = "CoreFoundation", kind = "framework")]
extern "C" {
    static kCFRunLoopDefaultMode: Ref;
    fn CFMachPortCreateRunLoopSource(allocator: Ref, port: Ref, order: isize) -> Ref;
    fn CFRunLoopGetCurrent() -> Ref;
    fn CFRunLoopAddSource(run_loop: Ref, source: Ref, mode: Ref);
    fn CFRunLoopRunInMode(mode: Ref, seconds: f64, once: bool) -> i32;
}

/// Kind, key or button, modifier flags.
static CAUGHT: Mutex<Vec<(u32, i64, u64)>> = Mutex::new(Vec::new());

const KEY_DOWN: u32 = 10;
const KEY_UP: u32 = 11;
const FLAGS: u32 = 12;
const SYSTEM: u32 = 14;
const SCROLL: u32 = 22;
const OTHER_DOWN: u32 = 25;
const OTHER_UP: u32 = 26;

unsafe extern "C" fn catch(_: Ref, kind: u32, event: Ref, _: Ref) -> Ref {
    // SAFETY: the event is valid for as long as this call lasts; only our own are looked into and dropped.
    unsafe {
        if kind < 32 && CGEventGetIntegerValueField(event, SOURCE_DATA) == SIGNATURE {
            // The key code of a key, or the button of a click.
            let what = CGEventGetIntegerValueField(event, if kind >= OTHER_DOWN { 3 } else { 9 });
            CAUGHT.lock().unwrap().push((kind, what, CGEventGetFlags(event) & 0x1F_0000));
            return std::ptr::null_mut();
        }
    }
    event
}

fn caught() -> Vec<(u32, i64, u64)> {
    // SAFETY: runs this thread's loop so that the tap is served.
    unsafe { CFRunLoopRunInMode(kCFRunLoopDefaultMode, 0.4, false) };
    std::mem::take(&mut CAUGHT.lock().unwrap())
}

#[test]
#[ignore]
fn real_input() {
    let Some(file) = std::env::var_os("AUDIT_REAL") else { return };
    let write = |ran: bool, results: &[(&str, bool, String)]| {
        let rows: Vec<_> = results
            .iter()
            .map(|(name, pass, detail)| serde_json::json!({ "name": name, "pass": pass, "detail": detail }))
            .collect();
        std::fs::write(&file, serde_json::json!({ "ran": ran, "results": rows }).to_string()).unwrap();
    };
    // SAFETY: takes nothing and returns a value.
    if !unsafe { AXIsProcessTrusted() } {
        return write(false, &[("Accessibility", false, "Not allowed for the app that ran the test".into())]);
    }
    let mask = [KEY_DOWN, KEY_UP, FLAGS, SYSTEM, SCROLL, OTHER_DOWN, OTHER_UP].iter().fold(0u64, |m, k| m | 1 << k);
    // SAFETY: the tap and its source live until the test process ends.
    unsafe {
        let tap = CGEventTapCreate(1, 0, 0, mask, catch, std::ptr::null_mut());
        if tap.is_null() {
            return write(false, &[("Event tap", false, "macOS refused it, so nothing was sent".into())]);
        }
        let source = CFMachPortCreateRunLoopSource(std::ptr::null_mut(), tap, 0);
        CFRunLoopAddSource(CFRunLoopGetCurrent(), source, kCFRunLoopDefaultMode);
    }
    // F19 does nothing anywhere: if it is not caught, nothing else is sent.
    keyboard(80, true, 0);
    keyboard(80, false, 0);
    if !caught().iter().any(|c| c.0 == KEY_DOWN && c.1 == 80) {
        return write(false, &[("Event tap", false, "It did not catch a probe, so nothing else was sent".into())]);
    }

    let mut results = Vec::new();
    let mut expect = |name: &'static str, kind: u32, what: i64, flags: u64| {
        let got = caught();
        let pass = got.iter().any(|c| c.0 == kind && (what < 0 || c.1 == what) && c.2 & flags == flags);
        results.push((name, pass, format!("caught (kind, code, flags): {got:?}")));
    };
    for (name, key, code) in [("Copy (Command+C)", Key::KEY_C, 8), ("Paste (Command+V)", Key::KEY_V, 9)] {
        let held = press_real(&[Key::KEY_LEFTMETA, key]);
        release_real(&held);
        expect(name, KEY_DOWN, code, 0x10_0000);
    }
    let held = press_real(&[Key::KEY_A]);
    release_real(&held);
    expect("A letter", KEY_DOWN, 0, 0);
    for (name, key) in [("Volume up", Key::KEY_VOLUMEUP), ("Volume down", Key::KEY_VOLUMEDOWN)] {
        send(key, true, 0);
        send(key, false, 0);
        expect(name, SYSTEM, -1, 0);
    }
    send(Key::BTN_MIDDLE, true, 0);
    send(Key::BTN_MIDDLE, false, 0);
    expect("Middle click", OTHER_DOWN, 2, 0);
    turn(10, 0);
    expect("Scroll", SCROLL, -1, 0);
    write(true, &results);
}

/// `press_combo` and `release_combo` send nothing in a test run, so the same steps are taken here.
fn press_real(keys: &[Key]) -> Vec<Key> {
    let mut held = 0;
    for &code in keys {
        held |= modifier(code);
        send(code, true, held);
    }
    keys.iter().rev().copied().collect()
}

fn release_real(keys: &[Key]) {
    let mut held = keys.iter().fold(0, |all, &code| all | modifier(code));
    for &code in keys {
        held &= !modifier(code);
        send(code, false, held);
    }
}
