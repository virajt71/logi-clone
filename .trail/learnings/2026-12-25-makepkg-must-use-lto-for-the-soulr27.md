---
title: "makepkg must use !lto for the Rust helper"
author: Soulr27
date: 2026-12-25
branch: feature/hidpp-engine
cost: { minutes: 13, tokens: 43821 }
id: l-365aaa70
scope: repo
status: active
src: agent
touches:
  - packaging/arch/PKGBUILD
  - native/hidpp-helper/src/hidpp/protocol.rs
  - electron/devices/helper.test.ts
  - electron/devices/helper.ts
  - electron/main.ts
  - electron/raise.ts
  - electron/tray.ts
  - native/hidpp-helper/Cargo.lock
  - native/hidpp-helper/Cargo.toml
  - native/hidpp-helper/README.md
---

packaging/arch/PKGBUILD needs options !lto. Why: makepkg's -flto=auto C flags build hidapi's C code as GCC LTO objects, which rust-lld cannot read, so hidpp-helper fails to link with undefined hid_* symbols although cargo build works outside makepkg.

`request` in `native/hidpp-helper/src/hidpp/protocol.rs` gives every request a new software id from a counter shared by all handles, and `open_node` in `native/hidpp-helper/src/hidpp/device.rs` drops a half-probed device. Why: every IRoot feature query otherwise looks the same, so a sleeping device's late reply was read as the answer to the next query and the MX Master 3 came up mislabelled, with feature indices shifted. Do not go back to one fixed software id (the mouser-rs original used MY_SW).

## Decided
The tray icon is put up by the bundled Rust helper (ksni, menu on activate), with Electron's Tray only as a fallback. A window already on the desktop is brought forward by a KWin script; a hidden one just needs showing.
Each device is handed to the engine as soon as it answers, and separate USB interfaces are probed in parallel (nodes on one interface stay in turn, as they reach the same hardware). The app starts the helper before anything else and applies the last settings from disk, without waiting for the page.

## Tried and ruled out
Electron's Tray on KDE: a left click does nothing (Activate succeeds, ItemIsMenu is false) and Linux has no way to open the menu from code. restore/show/focus for a minimised window: Wayland never reports it minimised to Electron, so it stayed minimised.
The single sequential scan took 10 to 13 s before the mouse worked: the node a Unifying receiver adds for its paired device times out 1.5 s on each silent slot, and nothing was reported until the whole scan ended.

In the code: `find` in `native/hidpp-helper/src/engine.rs`, `interface_of` in `native/hidpp-helper/src/hidpp/device.rs`, `electron/devices/saved.ts`

## Watch out
A test instance needs its own user data folder, and must be kept off the installed app's KWin scripts, or it replaces them.

In the code: `createTray` in `electron/tray.ts`, `raiseWindows` in `electron/raise.ts`, `native/hidpp-helper/src/tray.rs`
