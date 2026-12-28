# Logi Clone

A recreation of Logi Options+ for Linux and Windows (UI spec: `docs/reference/ui-reference.md`). It controls a Logitech MX mouse and
MX keyboard over HID++, and includes a LAN Flow engine in the manner of TwinDesk.

| System | State |
| --- | --- |
| Arch Linux (KDE Plasma) | The original target |
| Windows 10 and 11 | Ported; see [docs/windows.md](docs/windows.md) for what differs and what is untried |
| macOS, Android | Not started |

Open work is listed in [TODO.md](TODO.md).

## Layout

| Folder | What is in it |
| --- | --- |
| `src/` | The React pages (`screens/`, `components/`) and their saved settings (`store/`) |
| `electron/` | Main process: windows, tray, device helper bridge (`devices/`), Actions Ring (`ring/`), Flow (`flow-engine/`) |
| `electron/platform/` | The main process's per-system code: `linux/`, `windows/`, `macos/` |
| `shared/` | What both processes use: IPC types, and the lists of buttons, keys and actions (`catalog/`) |
| `native/hidpp-helper/` | Rust process that talks to the devices; see its README |
| `native/hidpp-helper/src/platform/` | The helper's per-system code: `linux/`, `windows/`, `macos/`, `android/` |
| `packaging/` | Per-system packaging: `linux/`, `windows/`, `macos/`, `android/` |
| `assets/` | The app icon |
| `docs/` | Windows port, Flow protocol and handoff plan, UI reference with screenshots, research notes |

Small differences (a key combination, a label) stay where they are used, chosen by `cfg` or `process.platform`.

## Development

Needs Node 22 and Rust. On Windows also the MSVC toolchain and the Visual Studio C++ build tools.

- `npm ci`, then `node node_modules/electron/install.js` if install scripts are blocked
- `npm start` builds and runs the app; build the helper first (below)
- `cargo build --release --locked --manifest-path native/hidpp-helper/Cargo.toml` builds the helper
- `npm run dev` runs Electron with Vite; `FLOW_ENGINE=mock` uses a pretend Flow engine
- `npm run check` type checks, runs the tests, and checks the formatting, lints and tests of the helper
- On Linux, `cargo test -- --ignored --test-threads=1` in `native/hidpp-helper` also tries the remapping, with made-up input devices

`node_modules` holds the Electron of the system that installed it, so run `npm ci` in each system's own checkout.

Settings are kept in `~/.config/logi-options-recreation` (Windows: `%APPDATA%\logi-options-recreation`). The package
name in `package.json` decides that folder, so changing it would leave saved profiles behind.

## Arch Linux

Build and install the package (uses the system `electron43`):

```bash
cd packaging/linux/arch && makepkg -si
```

Then run `logi-clone` or start "Logi Clone" from the app menu. If `node` and `npm` come from somewhere other than pacman
(Homebrew, asdf), build with `makepkg -d` and install the result with `sudo pacman -U logi-clone-*.pkg.tar.zst`.

Flow needs UDP 47801 (discovery) and TCP 47800 (sessions) open between the two computers. With firewalld running:

```bash
sudo firewall-cmd --permanent --add-port=47801/udp --add-port=47800/tcp && sudo firewall-cmd --reload
```

## Actions Ring shortcut (KDE Plasma)

Set it under Actions Ring > SETTINGS. It opens the ring at the cursor while the app is running. Electron's own global
shortcuts do not fire on KDE Wayland, so the app loads a small KWin script (needs `qdbus6` from `qt6-tools`) and reads
its signal from the user journal. The script and shortcut are removed when the app quits. Other desktops have no
system-wide shortcut; "TRY THE RING" still works there.

## Windows

Run from the checkout with `npm start`, or build an installer and a portable exe into `release/`:

```powershell
npm run dist:win
```

`LogiClone-Setup-0.1.0.exe` installs for the current user and adds Start menu and desktop shortcuts;
`LogiClone-Portable-0.1.0.exe` runs without installing. Neither is signed, so SmartScreen asks first
(More info, then Run anyway).

Quit Logi Options+ first: it overwrites this app's mouse settings. More in [docs/windows.md](docs/windows.md).

## Releasing

Raise `pkgrel` in `packaging/linux/arch/PKGBUILD` (and `pkgver` with the versions in `package.json` and `Cargo.toml`),
run `npm run check`, then build the package for each system. The Arch package build runs the checks again.
