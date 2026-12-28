---
title: "A Unifying receiver hears a device when it is switched on, not when Easy-Switch is held"
author: Soulr27
date: 2026-12-27
branch: feature/mouse-settings
cost: { minutes: 38, tokens: 73384 }
id: l-1341ab41
scope: repo
status: active
src: agent
touches:
  - native/hidpp-helper/src/engine.rs
  - native/hidpp-helper/src/hidpp/mod.rs
  - native/hidpp-helper/src/hidpp/receiver.rs
  - native/hidpp-helper/src/hidpp/tests.rs
  - packaging/arch/PKGBUILD
  - src/components/Badge.test.ts
  - src/components/Badge.tsx
  - src/screens/pages/AddDeviceScreen.tsx
  - native/hidpp-helper/src/hidpp/pairing.rs
  - electron/devices/config.ts
---

## Decided
The Add Device steps differ by receiver. Any connection notice from a previously empty slot counts as the newly paired device, whether or not its link is up yet.
The mouse's default pointer speed and wheel values are saved in full and written through a request that reads them back, because the helper treats an absent value as "leave it alone" and reports no write failures. A reset needs the device connected, because otherwise nothing could be confirmed. It keeps every Actions Ring profile because they are shared between devices. Disabled keys are saved as on again only once the keyboard has them, because otherwise the boxes would show what the keyboard does not do.

In the code: `restoreDefaults` in `src/store/reset.ts`, `reset_mouse` in `native/hidpp-helper/src/engine.rs`, `mouseDefaults` in `electron/devices/config.ts`
The screen asks for the power switch, and a paired device reconnecting is reported as already paired, because it is not a new pairing.

## Tried and ruled out
Holding Easy-Switch until the MX Master 3 blinks quickly, with the Unifying lock open: nothing arrives. Switching it off and on paired it at once. The first notice then carried the link-down bit.

In the code: `STEPS` in `src/screens/pages/AddDeviceScreen.tsx`, `unifying` in `native/hidpp-helper/src/hidpp/pairing.rs`
Holding Easy-Switch with the lock open: three 30 s windows on the real receiver heard nothing; switching off and on paired each time, because the receiver's count went from 0 to 1. A pairing that had succeeded was shown as failed because the receiver left the question about the new slot unanswered for 2 s, so reads of pairing entries are asked again.

In the code: `unifying` and `entry` in `native/hidpp-helper/src/hidpp/pairing.rs`, `src/screens/pages/AddDeviceScreen.tsx`
