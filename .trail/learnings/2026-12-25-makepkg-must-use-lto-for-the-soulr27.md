---
title: "makepkg must use !lto for the Rust helper"
author: Soulr27
date: 2026-12-25
branch: feature/hidpp-engine
cost: { minutes: 3, tokens: 5900 }
id: l-365aaa70
scope: repo
status: active
src: agent
touches:
  - packaging/arch/PKGBUILD
  - native/hidpp-helper/src/hidpp/protocol.rs
---

packaging/arch/PKGBUILD needs options !lto. Why: makepkg's -flto=auto C flags build hidapi's C code as GCC LTO objects, which rust-lld cannot read, so hidpp-helper fails to link with undefined hid_* symbols although cargo build works outside makepkg.

`request` in `native/hidpp-helper/src/hidpp/protocol.rs` gives every request a new software id from a counter shared by all handles, and `open_node` in `native/hidpp-helper/src/hidpp/device.rs` drops a half-probed device. Why: every IRoot feature query otherwise looks the same, so a sleeping device's late reply was read as the answer to the next query and the MX Master 3 came up mislabelled, with feature indices shifted. Do not go back to one fixed software id (the mouser-rs original used MY_SW).
