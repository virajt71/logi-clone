# Logi Clone

A recreation of Logi Options+ for Linux (UI spec: `docs/reference/ui-reference.md`). It controls a Logitech MX mouse and
MX keyboard over HID++, and includes a LAN Flow engine in the manner of TwinDesk.

## Layout

| Folder | What is in it |
| --- | --- |
| `src/` | The React pages (`screens/`, `components/`) and their saved settings (`store/`) |
| `electron/` | Main process: windows, tray, device helper bridge (`devices/`), Actions Ring (`ring/`), Flow (`flow-engine/`) |
| `shared/` | What both processes use: IPC types, and the lists of buttons, keys and actions (`catalog/`) |
| `native/hidpp-helper/` | Rust process that talks to the devices; see its README |
| `packaging/` | udev rules and the Arch package |
| `docs/` | Flow protocol, UI reference with screenshots, research notes |

## Development

- `npm ci`, then `node node_modules/electron/install.js` if install scripts are blocked
- `npm run dev` runs Electron with Vite; `FLOW_ENGINE=mock` uses a pretend Flow engine
- `npm run check` type checks, runs the tests, and checks the formatting, lints and tests of the helper
- `npm run build` builds the app; `cargo build --release --locked` in `native/hidpp-helper` builds the helper
- `cargo test -- --ignored --test-threads=1` in `native/hidpp-helper` also tries the remapping, with made-up input devices

Settings are kept in `~/.config/logi-options-recreation`. The package name in `package.json` decides that folder, so
changing it would leave saved profiles behind.

## Releasing

Raise `pkgrel` in `packaging/arch/PKGBUILD` (and `pkgver` with the versions in `package.json` and `Cargo.toml`), run
`npm run check`, then build the package below. The package build runs the type checks and tests again.

## Arch Linux

Build and install the package (uses the system `electron43`):

```bash
cd packaging/arch && makepkg -si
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
