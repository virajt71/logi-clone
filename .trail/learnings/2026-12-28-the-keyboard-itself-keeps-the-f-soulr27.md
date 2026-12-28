---
title: "The keyboard itself keeps the F-key swap and the OS layout, so the app does not save them"
author: Soulr27
date: 2026-12-28
branch: feature/flow
cost: { minutes: 1, tokens: 1453 }
id: l-1d894c9e
scope: repo
status: active
src: agent
touches:
  - native/hidpp-helper/src/hidpp/keyboard.rs
  - native/hidpp-helper/src/engine.rs
  - src/store/keyboardDevice.ts
  - src/store/reset.ts
---

## Decided
The Standard F keys and layout switches read and write the keyboard with readback, and nothing is saved in the app, because the keyboard stores both itself and a second copy could disagree with it. Before this they did nothing, because the app stored them and sent them nowhere. A switch the keyboard does not report is greyed out, because there is nothing it could change. Both were written, read back and restored on a real MX Mechanical; nobody checked that the keys then behave differently.

In the code: `set_standard_f_keys`, `set_os_layout`, `layouts_of` in `native/hidpp-helper/src/hidpp/keyboard.rs`.

## Watch out
The MX Mechanical has the Fn swap as feature 0x40A3 (not 0x40A0 or 0x40A2, which it lacks). Standard F keys is the cleared state, because the stored bit means "printed actions first".
"Linux layout" selects the Windows platform because feature 0x4531 on this keyboard lists Windows, macOS and iOS and no Linux. The "can be set" flag is the first byte of the feature info reply, because the reply was 03 00 03 03: checking the second byte greys the switch out.
A throwaway probe over raw hidraw must retry a broken-pipe write, because otherwise a Bolt keyboard looks absent. It must use a new software id per request, because otherwise late replies get credited to the wrong request.
