---
title: "Release checks cannot rely on Electron knowing it is packaged, and the app's internal name must stay"
author: Soulr27
date: 2026-12-27
branch: development
cost: { minutes: 79, tokens: 551143 }
id: l-81118fb2
scope: repo
status: active
src: agent
touches:
  - README.md
  - package.json
  - packaging/arch/PKGBUILD
  - tsconfig.electron.json
  - tsconfig.json
  - tsconfig.test.json
  - electron/main.ts
  - electron/navigation.test.ts
  - electron/navigation.ts
  - electron/ring/popup.ts
---

## Decided
The development server override is accepted only for this computer's address, because the Arch package runs on the system Electron, where `app.isPackaged` is false. The package name stays `logi-options-recreation`: it names the settings folder, so renaming it would leave saved profiles behind. Dependencies are pruned in `package()`, not `build()`, so that `check()` can run the tests.

In the code: `devServerUrl` in `electron/navigation.ts`, `packaging/arch/PKGBUILD`
Receivers are asked only on their vendor-page interface, never at slot 0xFF, and the node the kernel adds under a receiver for a paired device is skipped. The first question to a slot is resent every 250 ms. For 30 s after launch a scan follows 1 s after the last one. The helper is spawned before Electron is ready.
Why: the silent child node cost 10.5 s of every scan and the silent Bolt slot 0xFF 1.5 s before the keyboard; a device that dropped one request waited for the next scan.
Unpair by writing the receiver's HID++ 1.0 register ourselves (same registers as Solaar), no new dependency. The slot's pairing entry must name the device's model before anything is written, and the entry must be gone afterwards. Bluetooth and cable connections are not unpaired; the dialog sends the user to system settings.
Why: a wrong slot would remove another device, and an acknowledged write alone is not proof.
A receiver keeps a paired device's entry while it is away, so reachability is tracked: the 0x41 link notice, a 0x04/0x08/0x09 error, or three unanswered status questions mark it offline and drop its battery. Status is asked every 10 s without waiting for the answer, so a silent device cannot stall the mouse. A level or voltage is never turned into a percentage. A device found another way while its old entry is offline replaces it.

## Tried and ruled out
Resending does not help a mouse that is asleep: the receiver answers at once that it cannot reach it (error 0x09), and it appears when moved. Error 0x04 from a slot means the keyboard is not linked to the receiver at all.
What is left is mostly reading the MX Mechanical's feature table and controls over Bolt (about 1.5 s); caching it was not attempted.

In the code: `hidpp_nodes`, `worth_asking`, `open_node` in `native/hidpp-helper/src/hidpp/device.rs`, `scan_due` in `native/hidpp-helper/src/engine.rs`, `electron/main.ts`; timings print with HIDPP_DEBUG=1.

## Watch out
`--probe` reports only when the whole scan ends, so use the [timing] lines, not the output, to say when a device was ready.
Never test this against the real keyboard without the owner: pairing it back needs Solaar and another way to type. A stand-in receiver covers the steps, and an ignored test only reads the pairing entries (Bolt entry is 0x50+slot with model low byte first then the unit id; Unifying is 0x20+slot-1).

In the code: `native/hidpp-helper/src/hidpp/receiver.rs`, `Engine::remove` in `native/hidpp-helper/src/engine.rs`, `src/screens/device/RemoveKeyboard.tsx`
Do not run a test build with the user's settings while the installed app is running: quitting it releases the diverted buttons the installed app set, and that app does not know.

In the code: `native/hidpp-helper/src/hidpp/status.rs`, `Engine::add` in `native/hidpp-helper/src/engine.rs`, `src/store/connected.ts`, `src/components/Badge.tsx`
Read on the real receivers: an empty Unifying slot answers error 0x03, an empty Bolt slot answers 0x08. Treating only 0x03 as empty makes every Bolt removal report failure although the keyboard was unpaired. A stand-in receiver that answers 0x03 does not catch it.

In the code: `paired_model` in `native/hidpp-helper/src/hidpp/receiver.rs`
