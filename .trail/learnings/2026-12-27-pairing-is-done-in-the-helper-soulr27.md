---
title: "Pairing is done in the helper over receiver registers, and receivers are found even with nothing paired"
author: Soulr27
date: 2026-12-27
branch: feature/add-device
cost: { minutes: 27, tokens: 146692 }
id: l-da6e8428
scope: repo
status: active
src: agent
touches:
  - packaging/arch/PKGBUILD
  - src/components/art.tsx
  - src/screens/home/HomeScreen.tsx
  - electron/apps.ts
  - electron/atomic.ts
  - electron/devices/focus.ts
  - electron/devices/helper.ts
  - electron/devices/saved.ts
  - electron/flow-engine/discovery.test.ts
  - electron/flow-engine/discovery.ts
---

## Decided
The app pairs through Bolt and Unifying receivers itself (following Solaar, without needing it); Bluetooth is left to the system's manager. Receivers are counted from sysfs every 2 s, so one with no paired device still shows. A pairing runs on its own thread with its own handle, and turns the receiver's wireless notices on only for that time.
Error reports are dropped before event decoding, and the engine keeps each receiver open to hear link notices, so a device that was away at launch is looked for the moment it returns. A device that is not connected shows Offline; Unavailable is only for a value that cannot be read.

## Watch out
Opening, cancelling and timing out were run on the real Bolt and Unifying receivers; a successful pairing, unplugging mid-pairing and Bluetooth have only run against stand-ins. Rebuild the release helper before testing the app from the checkout: cargo test alone leaves the old one in use.

In the code: `native/hidpp-helper/src/hidpp/pairing.rs`, `native/hidpp-helper/src/pairing_session.rs`, `src/store/pairing.ts`, `src/screens/pages/AddDeviceScreen.tsx`
A HID++ 1.0 error for a question to feature index 0 looks like an unsolicited event (byte 3 is zero). Seen on the real receivers: it flipped an absent device to online for a moment.

In the code: `is_error_report`, `slot_come_back` in `native/hidpp-helper/src/hidpp/mod.rs`, `Listener` in `native/hidpp-helper/src/hidpp/receiver.rs`
