# Tactile

**Set up your Logitech MX mouse and keyboard on Linux and Windows, and use one set of them across three computers.**

Tactile is a free, open-source alternative to Logi Options+. It talks to the devices directly, so it needs no
Logitech software and no account, and it sends nothing to the internet.

> **Not affiliated with Logitech.** It is an independent recreation. "Logitech", "Logi Options+", "MX Master", "MX
> Mechanical", "Easy-Switch", "Logi Bolt" and "Unifying" are trademarks of their owner and are named here only to say
> what the app works with.

![Home screen with a mouse and a keyboard](docs/images/home.png)

**[What it does](#what-it-does)** · **[Tested on](#tested-on)** · **[Install](#install)** ·
**[Flow](#use-it-across-computers-flow)** · **[How it works](#how-it-works)** ·
**[Troubleshooting](#troubleshooting)** · **[Contributing](#contributing)**

## What it does

**Mouse**
- Give the buttons new actions, set gestures on a held button, and choose what the thumb wheel does.
- Set pointer speed, scroll direction, SmartShift and wheel mode.
- Set how fast each wheel scrolls, with acceleration for a fast spin of the main wheel. The thumb wheel is read
  through HID++, about seven times finer than its plain input.

**Keyboard**
- Remap the function and navigation keys, and switch off keys you do not want.
- Control the backlight, see the Easy-Switch channels, and set standard F keys and the keyboard's OS layout.
- Show the keyboard in any of 97 layouts (588 with variants). This changes the picture, not what the keys type.

**For each application**
- Keep a different set of mouse and keyboard settings for each program. It follows the window in front.

**Actions Ring**
- Open a ring of eight actions at the pointer with a button, a key or a shortcut.
- Make rings for single applications, buttons or keys, and export or import them.

**Spotlight Effects**
- Hold a button to dim the screen around the pointer, to point with a laser dot, or to magnify what is there.
- The magnifier is a live round lens beside the pointer, 1.5 to 4 times. It reads the screen only while the button is
  held. On Linux it needs the installed package.

**Flow: one mouse and keyboard for up to three computers**
- Push the pointer over the edge of a screen and the mouse and keyboard move to the next computer.
- Copy on one computer and paste on another: text, pictures, files and folders.
- Arrange, or turn to portrait, the monitors of both computers from one screen.

**The app itself**
- Battery and connection of each device, and pairing with Logi Bolt and Unifying receivers.
- 58 interface languages, 12 themes and 3 of your own, and Cards, Grid or List on the home screen.
- Notices for low battery, Caps, Num and Scroll Lock, and microphone mute.
- A readable JSON backup of your settings, restored part by part.

## Tested on

| | Status |
| --- | --- |
| **Arch Linux with KDE Plasma (Wayland)** | Fully tested and working |
| **Windows 11** | Fully tested and working |
| Other Linux distributions and desktops, and X11 in particular | Not tested yet |

Testing on other systems is planned. [Help is welcome](#contributing).

**Devices:** the **MX Master 3** mouse and the **MX Mechanical** keyboard. More Logitech devices may follow, and you
can [add one yourself](#add-another-device).

| Buttons | Keys |
| --- | --- |
| ![Mouse buttons](docs/images/buttons.png) | ![Keyboard keys](docs/images/keys.png) |

![Flow: the screens of two computers](docs/images/flow.png)

<sub>Screenshots are taken with stand-in devices.</sub>

## Install

**Quit Logi Options+ first** if it is installed. It writes its own settings back over this app's.

### Arch Linux

You need `base-devel`, `git`, `nodejs`, `npm` and a Rust toolchain.

```bash
git clone https://github.com/virajt71/tactile.git
cd tactile/packaging/linux/arch
makepkg -si
```

The package uses the system's `electron43`, installs the udev rule and adds "Tactile" to the application menu.
Replug the receivers (or restart) after the first install, so that the rule applies.

If `node` and `npm` do not come from pacman (Homebrew, asdf), build with `makepkg -d`, then install with
`sudo pacman -U tactile-*.pkg.tar.zst`.

| Optional package | For |
| --- | --- |
| `qt6-tools` | The KDE features (`qdbus6`) |
| `libkscreen` | Moving monitors |
| `wl-clipboard` | Copy and paste between computers |
| `libnotify` | Notices |
| `noto-fonts`, `noto-fonts-cjk` | Non-Latin interface languages |

### Windows 11

You need [Node.js 22](https://nodejs.org), [Rust](https://rustup.rs) with the MSVC toolchain, and the Visual Studio
C++ build tools.

```powershell
git clone https://github.com/virajt71/tactile.git
cd tactile
npm ci
npm run dist:win
```

`release/` then holds `Tactile-Setup-<version>.exe`, which installs for the current user, and
`Tactile-Portable-<version>.exe`, which runs without installing. They are not signed, so SmartScreen asks first:
choose "More info", then "Run anyway".

### First start

A short tour shows what is where. Skip it if you like; "Show the tour" under Settings on the home screen starts it again.

An installed copy then starts by itself when you sign in, in the background with only its tray icon. Settings on the
home screen turns that off.

Your devices appear on the home screen; press a key if the keyboard is asleep. Closing the window leaves the app in the
tray, and **remaps work only while it runs**. Choose Exit from the tray icon to quit.

### Upgrade or remove

To upgrade, `git pull` and build again, then restart the app from the tray. Upgrade every computer that shares a mouse.
An older version cannot read the settings file a newer one has written, so copy the settings folder first if you may
want to go back. To remove it on Arch: `sudo pacman -R tactile`.

Settings are kept in `~/.config/tactile` (Windows: `%APPDATA%\tactile`).

**Coming from Logi Clone** (the old name): settings and Flow pairings are copied over the first time Tactile starts.
On Arch, pacman asks to remove `logi-clone`; say yes. Quit the old app first. The Windows installer puts Tactile beside
the old app, so uninstall Logi Clone yourself.

## Scrolling with momentum

The MX Master 3's metal wheel can spin on by itself. These settings, on the mouse's **Point & Scroll** page under the
wheel, let it. These are the defaults; anything you have already changed stays as you set it.

| Setting | Default | Why |
| --- | --- | --- |
| **Smooth scrolling** | On | Off sends whole notches only, which makes the page jump |
| **Speed** | 50 | The mouse's own speed; lower settings move the page only a fraction per notch |
| **SmartShift sensitivity** | 80 | A light flick releases the wheel into free spin |
| **Acceleration** | On | A fast flick travels much further, while slow scrolling stays precise |

The first two matter most. To get momentum, flick the wheel once, briskly, until the ratchet clicking stops, let it
coast, and touch it to stop the page. To have it spin freely all the time, switch **SmartShift** off and set **Mode** to
**Free spin**. If a Chromium browser such as Brave still scrolls in steps, enable "Smooth scrolling" in its
`flags` page and restart it.

The thumb wheel has its own **Speed**, which sets how far it scrolls sideways and how far you turn it for each zoom,
volume or tab step. How both wheels work is in [docs/design/scrolling.md](docs/design/scrolling.md).

## Using it

| To | Do this |
| --- | --- |
| Remap a button or key | Open the device and click the button or key |
| Set up one application | Add it in the column on the right, then remap with it selected |
| Open the Actions Ring | Set a button or key to "Show Actions Ring", or set a shortcut in the ring's settings |
| Move or turn a monitor | Flow tab: drag it, or click it for Landscape, Portrait and Flip, then Apply and Keep |
| Copy to another computer | Copy, move the pointer across, paste. Flow tab > Sharing chooses what, or pauses |
| Change language, theme or layout | The gear on the home screen |
| Save or restore settings | The gear on the home screen, under Backup |

Backups are plain JSON and may be edited or shared. Settings for an application match by its name. Flow pairing and the
arrangement of monitors are not included.

## Use it across computers (Flow)

Every computer needs the app, on the same local network, with the mouse and keyboard paired to each of them on its own
Easy-Switch channel.

1. **Open the ports** to your own network: UDP 47801 to find each other, TCP 47800 to connect. On Windows, allow the app
   on **private** networks when the firewall asks. With firewalld (use your own address range):

   ```bash
   sudo firewall-cmd --permanent --add-rich-rule='rule family="ipv4" source address="192.168.1.0/24" port port="47801" protocol="udp" accept'
   sudo firewall-cmd --permanent --add-rich-rule='rule family="ipv4" source address="192.168.1.0/24" port port="47800" protocol="tcp" accept'
   sudo firewall-cmd --reload
   ```

2. **Pair.** Open the mouse, choose Flow and press **Add computer** on both. Press Pair on one, check that both show the
   same six-digit code, and confirm on both.
3. **Teach the channels.** Switch the mouse to each computer once with its Easy-Switch button.
4. **Place the screens** where they are on your desk, then push the pointer through the shared edge.

A third computer is added the same way. With three joined, one for each channel, **Add computer** is no longer shown.

## How it works

Each computer runs three parts. The **pages** show and save settings. The **main process** connects everything and talks
to the other computers. A small Rust program, the **device helper**, is the only part that touches the devices. If the
helper stops, the app starts it again and sends it your settings.

![The pages, the main process, the device helper, and what they talk to](docs/images/architecture/overview.svg)

### Talking to the devices

HID++ is the protocol Logitech devices speak beside ordinary mouse and keyboard input, through a receiver, Bluetooth or
a cable. The helper uses it to **write settings the device keeps itself**, such as DPI, SmartShift and backlight, and to
**take over a control**, so that pressing it tells the helper instead of doing its usual job. Where the device cannot do
that, the system's input is intercepted:

| Remapping | Linux | Windows |
| --- | --- | --- |
| Gesture and wheel-mode buttons | HID++ | HID++ |
| Middle, back and forward, wheel direction and speed | The input device is grabbed (evdev) | HID++ |
| Thumb wheel | HID++ | HID++ |
| Function keys and other keys HID++ knows | HID++ | HID++ |
| Insert, Home, End, Page up and down | The input device is grabbed (evdev) | Keyboard hook |
| Sending the new key or click | `uinput` | `SendInput` |

A remapped press goes from the helper straight to the system, without passing through the app's windows. Nothing is
taken over until a setting asks for it, and it is given back when the app exits.

### Inside the device helper

Each device has a thread of its own, which alone holds its handle. The engine loop only passes messages along and never
waits on a device, so a sleeping keyboard cannot hold up the mouse.

![Threads that feed the engine loop, and one thread for each device](docs/images/architecture/helper.svg)

### Moving to another computer

The computer that has the devices sends them. It moves nothing until the other one is ready, and it moves the keyboard
before the mouse, so that they are not parted if the keyboard refuses.

![The messages between two computers when the devices move](docs/images/architecture/flow-crossing.svg)

Computers are joined by TLS with a certificate on each. What you copy travels on a second connection between the same
two. The messages are set out in [docs/design/flow-protocol.md](docs/design/flow-protocol.md).

### When something fails

![The states of a device: found, online, away, stuck and reported](docs/images/architecture/device-lifecycle.svg)

| What fails | What happens |
| --- | --- |
| The helper or a watcher program stops | Started again after 1 s, then twice as long each time, up to 30 s |
| A setting does not take | Tried again after 1, 3, 9 and 27 s, then reported |
| A device stops answering | Opened again after 2 s, then twice as long each time, up to 60 s; reported after five tries |
| A saved file cannot be read | Kept aside as `*.corrupt-<time>` and reported |
| Another computer drops | Dialled again when it is heard, or at its last address |

What cannot be put right shows as a line on the home screen, and goes away once it is.

## Troubleshooting

| Symptom | What to check |
| --- | --- |
| No devices, or "Offline" | Replug the receiver; press a key or move the mouse. "On (computer name)" means Flow moved it there |
| Remaps stop working | Is the app still in the tray? On Windows, is Logi Options+ running? |
| The other computer is not found | Both searching? Ports open? Same network? **Try now** also tries its last address |
| "Press Add computer on the other computer" | Pairing needs both computers to be searching |
| "Update Tactile on both" | The two run different pairing versions |
| Pairing not recognised | Remove the computer on both sides and pair again |
| The pointer does not cross | Place the screens so that they share an edge. On KDE, restart the app if KWin was busy when it started |
| A blurred or tinted card sits behind the Actions Ring (KDE) | A desktop effect that blurs every window, such as Better Blur, is blurring the ring's see-through window. Add `tactile` to the window classes it leaves alone |
| A button does nothing over an administrator window (Windows) | Windows blocks input from ordinary programs there |
| Insert or Home is remapped on every keyboard (Windows) | Windows does not say which keyboard a key came from |

**Logs.** Start the app from a terminal with `tactile`, or read `journalctl --user -b | grep tactile`. Set
`HIDPP_DEBUG=1` for protocol detail. `/usr/lib/tactile/hidpp-helper --probe` prints the devices and their settings
without changing anything.

## Privacy and security

- **No account and no telemetry.** The only network traffic is Flow, on your local network.
- **Flow** uses TLS 1.3. A new computer is accepted only while you are searching and after both sides confirm the same
  code. A paired computer is trusted: it can move your devices, pointer and monitors. Remove it on both sides to revoke
  it.
- **What you copy** goes to every paired computer: text and pictures as you copy them, files when you cross over. A
  password its program marks as secret is never read. **One without the mark, such as from a web page or a document,
  is sent like other text**, so pause sharing first. Received files are kept for a day in the settings folder.
- **Device access on Linux.** The udev rule gives your session the receivers' HID++ interface, not the ones that carry
  typing and clicks, and also `/dev/uinput`, which any program you run can then use. Bluetooth and cabled Logitech
  devices have a single node, which stays open.
- **Flow's private key** is in `flow/identity.json` in the settings folder. Do not share that folder.
- **The app window** is sandboxed, cannot leave its own pages and is denied web permissions.

Please report a security problem to the repository owner privately, not in a public issue.

## Not built yet

- macOS and Android.
- Updating from inside the app: "Check for update" only says to rebuild.
- Screens for Logitech devices other than the two above.

## Contributing

Help is welcome, most of all with these:

- **Testing** on other Linux distributions, other desktops and X11. Say in an issue what worked and what did not, with
  the logs. Some features are written for KDE and will need work elsewhere; they are mostly in `electron/platform/linux/`.
- **More devices.**

### Add another device

The app now draws one mouse and one keyboard. Start with `hidpp-helper --probe`, which shows what your device reports.

| What | Where |
| --- | --- |
| The device's name and pages | `src/devices.ts` |
| Its drawing | `src/components/MouseArt.tsx`, `src/components/Keyboard.tsx` |
| Its buttons or keys and their actions | `shared/catalog/` |
| The HID++ control ids it uses | `native/hidpp-helper/src/hidpp/mouse.rs`, `keyboard.rs` |

### Development

```bash
npm ci
cargo build --release --locked --manifest-path native/hidpp-helper/Cargo.toml
npm start
```

If install scripts are blocked, also run `node node_modules/electron/install.js`. Give each system its own checkout, as
`node_modules` holds that system's Electron.

| Command | Does |
| --- | --- |
| `npm start` | Build and run |
| `npm run dev` | Run with Vite; `FLOW_ENGINE=mock` uses a pretend Flow engine |
| `npm run check` | Type checks, app tests, and the helper's format, lint and tests. CI runs it on Linux and Windows |
| `npm test` | App tests only |
| `npm run dist:win` | Windows installer and portable exe |

On Linux, `cargo test -- --ignored --test-threads=1` in `native/hidpp-helper` also tries remapping with made-up input
devices; it needs `/dev/uinput`. `HIDPP_RECORD=<file>` records the traffic with a device; the file holds serial numbers
and computer names, so remove them before sharing it.

| Folder | What is in it |
| --- | --- |
| `src/` | Pages, saved settings (`store/`), translations (`i18n/`) |
| `electron/` | Main process: the helper bridge (`devices/`), Actions Ring (`ring/`), Flow (`flow-engine/`), per-system code (`platform/`) |
| `shared/` | Message types and the lists of buttons, keys and actions |
| `native/hidpp-helper/` | The device helper; see its [README](native/hidpp-helper/README.md) |
| `packaging/` | Per-system packaging and the udev rule |
| `docs/` | Design notes, plans and research; see its [index](docs/README.md) |
| `scripts/` | Generates the keyboard layout data |

**Conventions**

- Interface text is written in English in the code and wrapped in `t()`. `src/i18n/lang/en.txt` numbers each string and
  the other languages translate by number. A test fails if a language drops below 90%.
- A new saved setting must be added to the backup's writer and reader in `src/store/backup.ts`.
- The package `name` in `package.json` decides the settings folder, so do not change it.
- Run `npm run check` before committing.

**Releasing:** raise `pkgrel` in `packaging/linux/arch/PKGBUILD` (for a new version also `pkgver` and the versions in
`package.json` and `Cargo.toml`); run `npm run check`, `npm audit` and `cargo audit`; build both packages; then try
devices, a remap, the ring and Flow on real hardware.

## Licence and credits

Tactile is released under the [MIT License](LICENSE). The licence covers this project's code and drawings; it grants
no rights to Logitech's trademarks.

The device helper is adapted from **mouser-rs** and keeps its authors' MIT notice; see its
[LICENSE](native/hidpp-helper/LICENSE). The keyboard layout data is generated from the XKB data of xkeyboard-config, and
the interface font is Outfit (SIL Open Font License). The architecture diagrams are made with
[Archify](https://github.com/tt-a1i/archify).
