# Phase 1: static recon, Windows (Machine A)

All items observed unless marked (inferred).

## Install
- Product: TwinDesk 3.3.5, vendor string `inukaasith`, GPL-3.0, NSIS installer (`Uninstall TwinDesk.exe /allusers`).
- Dir: `C:\Program Files\TwinDesk\`. `TwinDesk.exe` is 246 MB (stock Electron/Chromium: `ffmpeg.dll`, `resources.pak`, `snapshot_blob.bin`, `vk_swiftshader`).
- Internal package name is `macshare-win` (the project was a Mac-first tool; the Windows app is a client of it).

## Tech stack
- **Electron**, not packed: `resources\app\` holds plain JS (no `app.asar`), so no unpacking is needed. Entry: `windows\main.js`. Only npm dependency: `ws` ^8.23.0.
- Shared logic: `resources\app\shared\*.js`. Windows logic: `windows\*.js` (e.g. `link.js`, `server.js`, `discovery.js`, `kvm.js`, `clip.js`, `fclip.js`, `filerecv.js`, `filedrop.js`, `dragrecv.js`, `identity.js`, `hostpair.js`, `pairsync.js`, `remote-input.js`). Multi-device mesh: `windows\mesh\*`, with its own tests under `windows\mesh\test\`.
- Native helpers (`windows-helper\bin\`): `macshare-winhelper.exe` and `-multi.exe` (input hooks/injection, input lane), `tdfast.dll` (x64, arm64: Rust fast input lane), `twindesk-capture-*.exe`, `twindesk-vcam*`, `twindesk-shell-*.dll/.msix` (Explorer menu), `twindesk-calls.msix`, `twindesk-pad.exe`.
- Other: `resources\elevate.exe`, `windows\vendor\adb\*` (Android), `scrcpy-server`, `twindesk-relay.jar` (Android relay).

## Processes (running)
- 1 main (`windows\main.js`), gpu, network service, audio, video-capture, node utility, 2 renderers.
- Two `macshare-winhelper.exe` children.
- **No Windows service** (Win32_Service has no match), **no scheduled task**, **no Run key**. Auto-start: not found in Run keys, Startup folder or tasks (Startup folder only has an unrelated `Hermes_Gateway.vbs`). Possibly set at runtime via Electron `setLoginItemSettings` (inferred; check `settings.json`).

## Registry
- `HKCU\Software\TwinDesk\ShellMenu` only (Explorer context menu state).

## Firewall (inbound allow, all profiles)
- `TwinDesk` (program, any port), `TwinDesk (TCP 47800)`, `TwinDesk (adb)`, `TwinDesk (input lane)` (UDP, program `macshare-winhelper.exe`).

## Listening sockets (quick look, full mapping is Phase 2)
| Port | Proto | PID | Role |
|---|---|---|---|
| 47800 | TCP 0.0.0.0 | 7648 (main) | session server (TLS WebSocket per protocol doc) |
| 47801 | UDP 0.0.0.0 | 7648 (main) | discovery |
| 58086 | TCP 0.0.0.0 | 14516 (node utility) | unknown, likely file/HTTP server |
| 62352 | UDP 0.0.0.0 and :: | 5272 (winhelper) | input lane (ephemeral port) |

All bound to `0.0.0.0`, i.e. reachable from the whole LAN, not just the peer.

## Config, logs
- Electron userData is **`%APPDATA%\MacShare`** (name from the original Mac app), not `TwinDesk`.
- Files: `settings.json` (7 KB), `device.json`, `pairing.json`, `outbox.json`, `phone-return.json`, `shellmenu.json`, `lockfile`, `.update-started`. Updater: `%LOCALAPPDATA%\macshare-win-updater`.
- Logs: `shared\applog.js` writes to `app.getPath('userData')\logs` on Windows/Linux (no `logs` dir existed yet). `TWINDESK_LINK_STATS=1` enables link statistics (debug switch found in `applog.js`).
- Not read on purpose: `pairing.json` and `device.json` (device identity / trust material).

## Decisions and flags
- Because the JS ships unobfuscated, Phases 5-6 can start from source reading, and Frida/TLS interception may be unnecessary. TLS interception would still need your OK.
- **Clean-room conflict:** the project plan says the Flow engine is reimplemented from the protocol description only, without copying TwinDesk source (GPL-3.0). Reading the installed JS is fine for this analysis. Keep the findings as a protocol spec, and do not paste its code into the Flow engine.
