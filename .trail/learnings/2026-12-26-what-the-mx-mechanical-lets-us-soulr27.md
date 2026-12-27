---
title: What the MX Mechanical lets us control over HID++
author: Soulr27
date: 2026-12-26
branch: feature/keyboard-controls
cost: { minutes: 67, tokens: 405033 }
id: l-76084c8a
scope: repo
status: active
src: agent
touches:
  - electron/devices/helper.ts
  - electron/devices/saved.test.ts
  - electron/devices/saved.ts
  - electron/main.ts
  - electron/preload.ts
  - electron/ring/run.test.ts
  - electron/ring/run.ts
  - native/hidpp-helper/src/actions.rs
  - native/hidpp-helper/src/engine.rs
  - native/hidpp-helper/src/hidpp/device.rs
---

## Decided
The keyboard is the source of truth for its backlight: the app shows what it reports and writes only when something is changed on screen. F, volume and top-row keys are diverted over HID++; Insert, Home, End and Page up/down have no control id, so they are remapped by grabbing the keyboard's input node, only while one is remapped, and never while a key is held.
Every backlight change is read back and fails visibly. The MX Mechanical stops answering within seconds of the last key press, which is when someone is clicking in the app, so writes can fail; before, the screen kept showing the requested value. Keys are switched off in the keyboard itself (feature 0x4521), which keeps them off after the helper exits; the app writes the list again at start, on reconnect and on refresh.
A ring profile is linked by device, input and application profile, and starts as a copy of the general ring, which is also the migration for older remaps. Unmapping keeps the profile so mapping again restores it; resetting a device removes its rings.
Deleting a button's or key's ring profile gives that input back its own function (custom gestures lose only the ring directions), so nothing falls back to the general ring.

## Watch out
Backlight effect ids are 0 to 6 with 1 not offered in the app; the earlier guess of list position plus one was wrong. A Bolt receiver sometimes fails a write with a broken pipe that succeeds 20 ms later.

In the code: `parse_backlight`, `backlight_params` in `native/hidpp-helper/src/hidpp/keyboard.rs`, `request` in `native/hidpp-helper/src/hidpp/protocol.rs`, `keyboards` in `native/hidpp-helper/src/hook.rs`, `src/store/keyboardDevice.ts`
Readback is not the same as what the LEDs show; only a person can confirm that.

In the code: `write_backlight`, `set_disabled_keys` in `native/hidpp-helper/src/hidpp/keyboard.rs`, `refresh` in `native/hidpp-helper/src/engine.rs`
The MX Mechanical answers in about 20 ms while awake but needs 0.6 to 1.1 s after a few seconds idle, and drops a single request sent meanwhile. That is the device's power saving, not the app: resend rather than lengthen the timeout.

In the code: `ensureRings` in `src/store/ringLinks.ts`, `request_waking` in `native/hidpp-helper/src/hidpp/protocol.rs`

## Tried and ruled out
The guess that choosing the already stored effect leaves another one running was not borne out: readback showed the stored write taking effect. The effect is still also started outright, as that costs one request. The original report (Static over Random) was not reproduced by readback.
No custom effects: the keyboard has no per-key or colour lighting feature, and animating brightness would mean repeated persistent writes.
A ripple spreading from the pressed key: the keyboard reports no per-key or colour lighting feature (no 0x8070, 0x8071, 0x8080, 0x8081 or 0x8040), and its backlight feature only picks among built-in effects. The nearest built-in one is Reaction. Undocumented internal features were not probed.

In the code: `deleteLinkedRing` in `src/store/ringLinks.ts`
Probed, with the owner accepting the risk: the undocumented feature 0x18A1 on the MX Mechanical answers its functions 0 to 2 with HID++ error 5, both normally and with hidden features switched on through 0x1E00, and has no function 3. So there is no usable route to per-key light, and no water-drop ripple. Do not probe 0x1802 or 0x1805 (reset and pairing state).

In the code: `native/hidpp-helper/src/hidpp/keyboard.rs`
