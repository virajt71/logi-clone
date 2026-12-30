# Logi Clone

**Set up a Logitech MX mouse and keyboard on Linux and Windows, and use them across up to three computers.**

Logi Clone is an independent, unofficial, open-source recreation of Logi Options+. It speaks Logitech's HID++ protocol
to the devices directly, so it needs no Logitech software and no account, and it sends nothing to the internet.

- **Remap** buttons, keys, gestures and the thumb wheel, differently for each application.
- **Tune** pointer speed, scrolling, SmartShift and the keyboard's backlight.
- **Move between computers** by pushing the pointer over a screen edge; the keyboard and your clipboard follow.

> **Not affiliated with Logitech.** "Logitech", "Logi Options+", "MX Master", "MX Mechanical", "Easy-Switch", "Logi
> Bolt" and "Unifying" are trademarks of their owner and are named here only to say what the app works with.

![Home screen with a mouse and a keyboard](docs/images/home.png)

| Buttons | Keys |
| --- | --- |
| ![Mouse buttons](docs/images/buttons.png) | ![Keyboard keys](docs/images/keys.png) |

![Flow: the screens of two computers](docs/images/flow.png)

<sub>Screenshots are taken with stand-in devices.</sub>

**Works with** the MX Master 3 and the MX Mechanical on Arch Linux with KDE Plasma (the main target) and on Windows 10
and 11. [What works where](#what-works-where) has the details.

## Contents

- [Features](#features)
- [How it works](#how-it-works)
- [What works where](#what-works-where)
- [Install](#install)
- [First run](#first-run)
- [Using it](#using-it)
- [Troubleshooting](#troubleshooting)
- [Security and privacy](#security-and-privacy)
- [Development](#development)
- [Status and roadmap](#status-and-roadmap)
- [Licence and credits](#licence-and-credits)

## Features

**Mouse**
- Remap the buttons, set gestures on a held button, and choose what the thumb wheel does.
- Pointer speed, scroll direction, SmartShift and wheel mode.
- A different set of all of these for each application.

**Keyboard**
- Remap the function and navigation keys, for all applications or per application.
- Backlight, Easy-Switch channels, keys to switch off, standard F keys and the keyboard's OS layout.
- Draw the keyboard with any of 97 layouts (588 with variants). This changes the picture, not what the keys type.

**Devices**
- Battery and connection on every page, and pairing with Logi Bolt and Unifying receivers.
- A device that has moved reads "On <computer>"; one that is switched off or out of reach reads "Offline".

**Spotlight Effects**
- Hold a button to dim the screen around the pointer, or to point with a laser dot, on Windows and KDE Wayland.

**Actions Ring**
- A ring of eight actions at the pointer, opened by a button, a key or a shortcut.
- Rings for single applications, buttons or keys, with export and import.

**Flow**
- Push the pointer over a screen edge to move the mouse, and the keyboard with it, to another computer.
- Up to three computers, one for each Easy-Switch channel.
- Move monitors, or turn them to portrait, on either computer from one screen. The change reverts unless you keep it.
- Copy on one computer and paste on the other: text and pictures at once, files and folders when you cross over.

**App**
- 58 interface languages, 12 themes and 3 of your own, and Cards, Grid or List on the home screen.
- Notices for low battery, Caps/Num/Scroll Lock and microphone mute.
- A readable JSON backup of every button, key, ring and setting, restored part by part.
- A helper or device that stops answering is restarted or reopened. What cannot be put right is said on the home screen.

## How it works

Three parts run on each computer. The pages show and save settings, the main process connects everything and talks to
the other computer, and a small Rust program, the helper, is the only part that touches the devices.

```mermaid
flowchart LR
  subgraph PC["One computer"]
    direction LR
    subgraph App["Electron app"]
      UI["Pages (React)<br/>src/"]
      Main["Main process<br/>electron/"]
    end
    Helper["Device helper (Rust)<br/>native/hidpp-helper/"]
    Desktop["Desktop<br/>front window, monitors,<br/>pointer, clipboard"]
  end
  Devices["MX mouse and<br/>MX keyboard"]
  Peer["Other computers<br/>(up to two)"]

  UI <-->|IPC| Main
  Main <-->|"JSON lines over stdio"| Helper
  Helper <-->|"HID++ settings and events"| Devices
  Helper -->|"remapped keys and clicks"| Desktop
  Main <--> Desktop
  Main <-->|"UDP 47801 to find<br/>TLS 47800 to talk"| Peer
```

The split keeps a fault in one part from taking the others down: if the helper stops, the app starts it again and sends
it the settings once more.

### Talking to the devices

HID++ is the protocol Logitech devices speak beside ordinary mouse and keyboard input, through a receiver, Bluetooth or
a cable. The helper uses it in two ways: to **write settings the device keeps itself**, such as DPI, SmartShift and
backlight, and to **take over a control**, so that pressing it tells the helper instead of doing its usual job. Where
the mouse or keyboard cannot do that, the system's input is intercepted:

| Remapping | Linux | Windows |
| --- | --- | --- |
| Gesture and wheel-mode buttons | HID++ | HID++ |
| Middle, back and forward, wheel direction, thumb wheel | The input device is grabbed (evdev) | HID++ |
| Function keys and other keys HID++ knows | HID++ | HID++ |
| Insert, Home, End, Page up/down | The input device is grabbed (evdev) | Keyboard hook |
| Sending the new key or click | `uinput` | `SendInput` |

Nothing is taken over until a setting asks for it, and it is given back when the app exits.

### A setting, and a button press

```mermaid
sequenceDiagram
  participant P as Pages
  participant M as Main process
  participant E as Helper engine
  participant D as Device thread
  participant H as Mouse

  P->>M: save the settings
  M->>M: write device-settings.json
  M->>E: config (what each control does)
  E->>D: configure
  D->>H: HID++ writes (DPI, SmartShift, diverted buttons)

  Note over E,H: Later, a remapped button is pressed
  H->>E: the press, from the input hook or the device thread
  E->>E: look up its action
  Note right of E: The action goes out as a virtual key or click.<br/>Only the Actions Ring and Spotlight go to the main process.
```

A remapped button does not pass through Electron, so it is as quick with the window closed as with it open.

### Inside the helper

Each device has a thread of its own, which alone holds its handle. The engine loop only passes messages along and never
waits on a device, so a sleeping keyboard cannot delay the mouse.

```mermaid
flowchart TB
  In["stdin thread<br/>requests from the app"] --> Loop
  Scan["scan thread<br/>finds devices"] --> Loop
  Hook["hook threads<br/>grabbed mouse and keys"] --> Loop
  Loop{{"Engine loop<br/>routes, never blocks"}}
  Loop <--> Mouse["mouse thread<br/>owns its handle"]
  Loop <--> Keys["keyboard thread<br/>owns its handle"]
  Loop --> Out["stdout: devices, answers, problems"]
  Loop --> Inject["virtual input device"]
  Mouse <--> M(("Mouse"))
  Keys <--> K(("Keyboard"))
```

### Moving to another computer (Flow)

The computer that has the devices is in charge of sending them. It moves nothing until the other one has said it is
ready, and it moves the keyboard before the mouse, so that the two are not parted if the keyboard refuses.

```mermaid
sequenceDiagram
  participant A as Computer A (has the devices)
  participant D as Keyboard and mouse
  participant B as Computer B

  Note over A,B: Paired once with a six-digit code, then connected over TLS
  A->>A: the pointer is pushed over the shared edge
  A->>B: enter (put your pointer here)
  B-->>A: entered
  A->>D: keyboard, switch to B's channel
  A->>D: mouse, switch to B's channel
  A->>B: moved (these devices are coming)
  B->>B: look for them
  B-->>A: arrived
```

Which channel belongs to which computer is learnt by using each Easy-Switch button once: every computer tells the
others which channel it is for each device, and which devices it has now, so that each can show where a device is. What is copied travels on a second connection between the same two
computers. The messages are set out in [docs/flow-protocol.md](docs/flow-protocol.md).

### When something fails

| What fails | What happens |
| --- | --- |
| The helper stops | Started again after 1 s, then twice as long each time, up to 30 s |
| A watcher program (clipboard, KWin, D-Bus) stops | Started again the same way. A program that is not installed is reported instead |
| A setting does not take | Tried again after 1, 3, 9 and 27 s, then reported |
| A device stops answering | Its handle is opened again after 2 s, then twice as long each time, up to 60 s; reported after five tries |
| A saved file cannot be read | Kept aside as `*.corrupt-<time>` and reported; a damaged Flow identity turns Flow off |
| The other computer drops | Dialled again when it is heard, or at its last address |

```mermaid
stateDiagram-v2
  [*] --> Found: scan
  Found --> Online: settings written
  Online --> Away: switched off or moved
  Away --> Online: heard again
  Online --> Stuck: six asks unanswered
  Stuck --> Online: reopened and answering
  Stuck --> Reported: five reopens failed
  Reported --> Online: answers again
```

What cannot be put right shows as a line on the home screen, and goes away once it is.

## What works where

| System | State |
| --- | --- |
| Arch Linux, KDE Plasma (Wayland) | The main target. Packaged, and in daily use |
| Other Linux desktops on X11 | Expected to work apart from the KDE items below. Not tried |
| Other Linux desktops on Wayland | Device settings work; see below. Not tried |
| Windows 10 and 11 | Supported, less tested. See [what was tried](docs/windows.md#tried-on-hardware) |
| macOS, Android | Not started |

These need **KDE Plasma** on Linux:

| Feature | Elsewhere on Linux |
| --- | --- |
| Per-application profiles | Not applied |
| Actions Ring keyboard shortcut | Not available; buttons and keys still open the ring |
| Spotlight Effects | X11 and other desktops: the button keeps its own function |
| Flow by screen edge | Wayland: not available. X11: the pointer is polled |
| Moving monitors | Shown, but cannot be moved |

Copy and paste between computers needs **Wayland** with `wl-clipboard` (tried on KDE), or Windows.

**Devices.** The screens are drawn for the **MX Master 3** and the **MX Mechanical**, and those are the two it is
tried with. Other Logitech devices are not supported.

## Install

### Arch Linux

You need `base-devel`, `git`, `nodejs`, `npm` and a Rust toolchain.

```bash
git clone https://github.com/virajt71/logi-clone.git
cd logi-clone/packaging/linux/arch
makepkg -si
```

The package uses the system's `electron43`, installs the udev rule, and adds "Logi Clone" to the application menu.
If `node` and `npm` come from somewhere other than pacman (Homebrew, asdf), build with `makepkg -d` and install with
`sudo pacman -U logi-clone-*.pkg.tar.zst`.

Optional packages:

| Package | For |
| --- | --- |
| `qt6-tools` | `qdbus6`, used by the KDE features |
| `libkscreen` | Moving monitors |
| `wl-clipboard` | Copy and paste between computers |
| `libnotify` | Notices |
| `noto-fonts`, `noto-fonts-cjk` | Non-Latin interface languages |

**Upgrade:** `git pull` and run `makepkg -si` again. Then choose Exit from the tray icon and start the
app again. Upgrade every computer that shares a mouse, so that they agree on where the devices are.

**Going back to an older version:** it cannot read the settings file a newer one has written. Copy the settings folder
before upgrading if you may want to return.

**Remove:** `sudo pacman -R logi-clone`. Settings stay in `~/.config/logi-options-recreation`.

### Windows

You need [Node.js 22](https://nodejs.org), [Rust](https://rustup.rs) with the MSVC toolchain, and the Visual Studio
C++ build tools.

```powershell
git clone https://github.com/virajt71/logi-clone.git
cd logi-clone
npm ci
npm run dist:win
```

`release/` then holds `LogiClone-Setup-<version>.exe`, which installs for the current user, and
`LogiClone-Portable-<version>.exe`, which runs without installing. Neither is signed, so SmartScreen asks first
("More info", then "Run anyway").

**Quit Logi Options+ first.** It writes its own settings back over this app's. The app offers to end its agent while
it is running.

## First run

1. **Linux: replug the receivers** (or restart) after the first install, so that the udev rule applies.
2. **Start the app.** Devices appear on the home screen. A keyboard may need a key press to wake.
3. **Closing the window** leaves the app running in the tray; remaps work only while it runs. Choose Exit from the
   tray icon to quit.

### Flow between two computers

Both computers need the app, on the same local network, and the devices paired to both (one Easy-Switch channel each).

1. **Open the ports** on both computers: UDP 47801 to find each other, TCP 47800 to connect. Allow them from your own
   network only.

   firewalld (replace the address range with yours):

   ```bash
   sudo firewall-cmd --permanent --add-rich-rule='rule family="ipv4" source address="192.168.1.0/24" port port="47801" protocol="udp" accept'
   sudo firewall-cmd --permanent --add-rich-rule='rule family="ipv4" source address="192.168.1.0/24" port port="47800" protocol="tcp" accept'
   sudo firewall-cmd --reload
   ```

   On Windows, allow the app on **private** networks when Windows Defender Firewall asks.

2. **Pair.** Open a mouse, choose Flow, and press **Add computer on both computers**. Press Pair on one, check that both
   show the same six-digit code, and confirm on both.
3. **Teach the channels.** Switch the mouse to each computer once with its Easy-Switch button. A third computer is
   added the same way; once there are three, **Add computer** is no longer shown.
4. **Place the screens** by dragging them where they are on your desk. Push the pointer through the shared edge.

## Using it

| To | Do this |
| --- | --- |
| Remap a button or key | Open the device and click the button or key |
| Set up one application | Add it in the column on the right, then remap with it selected |
| Open the Actions Ring | Set a button or key to "Show Actions Ring", or set a shortcut under Actions Ring settings |
| Move or turn a monitor | Flow tab: drag it, or click it for Landscape, Portrait and Flip, then Apply and Keep |
| Copy to the other computer | Copy, move the pointer across, paste. Flow tab > Sharing chooses what, or pauses |
| Change language, theme, layout | The gear on the home screen |
| Save or restore settings | The gear on the home screen, under Backup |

**Backups** are plain JSON and may be edited or shared. Per-application settings match by application name, so they
apply on another computer only where the name is the same. Flow pairing and monitor arrangement are not included.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| No devices, or "Offline" | Replug the receiver; press a key or move the mouse. "On <computer>" means Flow moved it there |
| Remaps stop working | Is the app still in the tray? On Windows, is Logi Options+ running? |
| The other computer is not found | Both searching? Ports open? Same network? Run `systemctl is-active firewalld`. **Try now** also tries the address the computer was last connected at |
| "Press Add computer on the other computer" | Pairing needs both computers to be searching |
| "Update Logi Clone on both" | The two run different pairing versions |
| Pairing not recognised | Remove the computer on both sides and pair again |
| Pointer does not cross | On Linux Wayland this needs KDE. Restart the app if KWin was busy when it started |
| A line about a failure on the home screen | It says what failed and goes away once that is put right |
| A file named `*.corrupt-<time>` in the settings folder | A saved file could not be read and was kept aside |
| A button does nothing over an administrator window (Windows) | Windows blocks input from ordinary programs there |

**Logs.** Start the app from a terminal with `logi-clone`, or read `journalctl --user -b | grep logi-clone`. Set
`HIDPP_DEBUG=1` for protocol detail. `/usr/lib/logi-clone/hidpp-helper --probe` prints the devices and their settings
without changing anything.

## Security and privacy

- **No account, no telemetry.** The app sends nothing to the internet. Its only network traffic is Flow, on your local
  network.
- **Flow** uses TLS 1.3 with a certificate on each computer. A new computer is accepted only while you are searching,
  and only after both sides confirm the same code; the code cannot be forced to match by a machine in between. A
  paired computer is trusted: it can move your devices, pointer and monitors. Remove it on both sides to revoke it.
  Protocol: [docs/flow-protocol.md](docs/flow-protocol.md).
- **Copied things.** Text and pictures go to every paired computer as you copy them; files when you cross over. A
  password its program marks as secret is never read. **One without the mark, such as from a web page or a document,
  cannot be told apart and is sent**: pause sharing first. Received files are kept for a day in the settings folder.
- **Device access (Linux).** The udev rule grants your session the receivers' HID++ interface only, not the interfaces
  that carry typing and clicks, and also grants `/dev/uinput`, which is needed to send remapped input. Any program you
  run can use `uinput` too. Bluetooth and cabled Logitech devices expose a single node, which stays open.
- **Stored data** is in `~/.config/logi-options-recreation` (Windows: `%APPDATA%\logi-options-recreation`). Flow's
  private key is in `flow/identity.json`, readable by you only on Linux. Do not share that folder.
- **The app window** runs sandboxed, cannot navigate away from its own pages, and is denied web permissions.

To report a security problem, contact the repository owner privately rather than opening a public issue.

## Development

### Setup

```bash
npm ci
cargo build --release --locked --manifest-path native/hidpp-helper/Cargo.toml
npm start
```

If install scripts are blocked, also run `node node_modules/electron/install.js`. `node_modules` holds the Electron of
the system that installed it, so give each system its own checkout.

| Command | Does |
| --- | --- |
| `npm start` | Build and run |
| `npm run dev` | Run with Vite; `FLOW_ENGINE=mock` uses a pretend Flow engine |
| `npm run check` | Type checks, app tests, and the helper's format, lint and tests. CI runs it on Linux and Windows |
| `npm test` | App tests only |
| `npm run dist:win` | Windows installer and portable exe |

On Linux, `cargo test -- --ignored --test-threads=1` in `native/hidpp-helper` also tries remapping with made-up input
devices; it needs `/dev/uinput`. `HIDPP_RECORD=<file>` records what passes between the helper and a device; the file
holds serial numbers and computer names.

What still needs trying on a Windows computer is listed in [docs/windows-test-plan.md](docs/windows-test-plan.md).

### Folders

| Folder | What is in it |
| --- | --- |
| `src/` | Pages (`screens/`, `components/`), saved settings and their sending to the devices (`store/`), translations (`i18n/`) |
| `electron/` | Windows, tray, the helper bridge (`devices/`), Actions Ring (`ring/`), Flow (`flow-engine/`) |
| `electron/platform/` | Per-system code of the main process |
| `shared/` | What both processes use: message types and the lists of buttons, keys and actions |
| `native/hidpp-helper/` | The helper; see its [README](native/hidpp-helper/README.md) |
| `packaging/` | Per-system packaging and the udev rule |
| `docs/` | Flow protocol, Windows port and test plan; design plans (`plans/`), notes on the original app (`reference/`) and research |
| `scripts/` | Generates the keyboard layout data |

Small differences between systems stay where they are used, chosen by `cfg` or `process.platform`.

### Conventions

- **The helper** runs one thread for each device and its engine loop never waits on a device; see its README.
- **Settings** are saved by the pages and passed to the helper; the keyboard is the source of truth for what it keeps
  itself. The package `name` in `package.json` decides the settings folder, so do not change it.
- **Interface text** is written in English in the code and wrapped in `t()`. `src/i18n/lang/en.txt` numbers each
  string; the other files translate by number. A test fails if a language drops below 90%.
- **A new saved setting** must be added to the backup's writer and reader in `src/store/backup.ts`.
- **A new button, key or action** goes in `shared/catalog/`.
- Run `npm run check` before committing.

### Releasing

1. Raise `pkgrel` in `packaging/linux/arch/PKGBUILD`. For a new version, also raise `pkgver` and the versions in
   `package.json` and `native/hidpp-helper/Cargo.toml`.
2. Run `npm run check`, `npm audit` and, in `native/hidpp-helper`, `cargo audit`.
3. Build the Arch package (it runs the checks again) and the Windows build.
4. On each system, try on real hardware: devices found, a remap, the ring, and Flow in both directions.

## Status and roadmap

Version 0.1.0. The full checklist is in [TODO.md](TODO.md).

**Not built**
- Updating from inside the app; "Check for update" only says to rebuild.
- macOS and Android.

**Built but not proven**
- The reliability work, on real hardware: remaps, gestures, profiles and waking a sleeping keyboard.
- On Windows: receivers and USB cables, Insert/Home/End/Page remapping, sleep and resume, the tray menu.
- On Linux: pairing a device to a receiver under the narrowed udev rule.

## Licence and credits

Logi Clone is released under the [MIT License](LICENSE). The licence covers this project's code and drawings; it grants
no rights to Logitech's trademarks.

The device helper in `native/hidpp-helper` is adapted from **mouser-rs** and keeps its authors' MIT notice; see its
[LICENSE](native/hidpp-helper/LICENSE). The keyboard layout data is generated from the XKB data of xkeyboard-config,
and the interface font is Outfit (SIL Open Font License). Flow follows the shape of
TwinDesk's published architecture with its own, incompatible protocol.
