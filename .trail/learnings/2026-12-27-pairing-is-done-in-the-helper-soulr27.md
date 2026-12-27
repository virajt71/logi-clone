---
title: "Pairing is done in the helper over receiver registers, and receivers are found even with nothing paired"
author: Soulr27
date: 2026-12-27
branch: feature/add-device
cost: { minutes: 13, tokens: 103183 }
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

## Watch out
Opening, cancelling and timing out were run on the real Bolt and Unifying receivers; a successful pairing, unplugging mid-pairing and Bluetooth have only run against stand-ins. Rebuild the release helper before testing the app from the checkout: cargo test alone leaves the old one in use.

In the code: `native/hidpp-helper/src/hidpp/pairing.rs`, `native/hidpp-helper/src/pairing_session.rs`, `src/store/pairing.ts`, `src/screens/pages/AddDeviceScreen.tsx`
