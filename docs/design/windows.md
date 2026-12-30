# Windows

The app and its device helper run on Windows 10 and 11. The Linux build is the same source; what differs is chosen
when the helper is compiled (`cfg`) and, in the app, by `process.platform`.

## What stands in for what

| Linux | Windows |
| --- | --- |
| hidraw, one node per device | hidapi; short and long reports on separate collections (`src/platform/windows/transport.rs`) |
| Receivers found in sysfs | Receivers found by listing HID devices |
| evdev grab of the mouse for middle, back, forward, wheel direction, thumb wheel | The mouse does it itself: HID++ 0x1B04, 0x2121, 0x2150 (`src/hidpp/mouse.rs`) |
| evdev grab of the keyboard for Insert, Home, End, Page up/down | Low-level keyboard hook |
| uinput | `SendInput` |
| KWin reports the window in front | The helper reports the program in front |
| KWin global shortcut and ring placement | Electron global shortcut, placed at the cursor by the app |
| Desktop entries and icon themes | Start menu shortcuts and each program's own icon |
| `ksni` tray in the helper | Electron's tray |
| The desktop's Bluetooth manager | Settings > Bluetooth |
| `~/.config/logi-options-recreation` | `%APPDATA%\logi-options-recreation` |

## Differences from Linux

- **Navigation keys.** While Insert, Home, End or Page up/down is remapped, it is remapped on every keyboard: Windows
  does not tell a hook which keyboard a key came from. The number pad's keys are left alone.
- **Administrator windows.** Windows refuses input from an ordinary program to one run as administrator, so actions
  do nothing while such a window is in front. A remapped button still does not do its own job there.
- **If the helper is killed**, diverted buttons and wheels stay diverted until the mouse is switched off and on, or
  the app is started again and closed. On Linux only the gesture and wheel-mode buttons behave that way.
- **Brightness** changes built-in screens (WMI), not most external monitors, and takes about a second.
- **Microphone mute** sends Win+Alt+K, which Windows 11 applies to calls only.
- **Lock** locks the workstation directly, since Win+L cannot be typed by a program.
- **Application profiles** list what the Start menu holds as shortcuts to programs. Store apps are not listed, but can
  be added by choosing their program file.
- **Keyboard drawing** keeps its Linux legends.
- **Window shortcuts** follow Windows: Task view is Win+Tab, maximize and minimize are Win+Up and Win+Down, area
  screenshot is Win+Shift+S.
- **Unsigned installer.** `npm run dist:win` builds an installer and a portable exe; SmartScreen asks before running
  them. The app does not start with Windows.
- **Flow** needs UDP 47801 and TCP 47800 let through Windows Defender Firewall on private networks.

## Logi Options+

Options+ talks to the same devices over the same protocol and writes its own settings back. Seen with an MX Master 3:
a few seconds after the mouse reconnected, Options+ rewrote which buttons report movement and the wheel's direction,
over what this app had set. With `logioptionsplus_agent.exe` closed, the settings stayed. Quit it while using this
app (Task Manager, or `Stop-Process -Name logioptionsplus_agent`); it comes back at the next sign-in. Its
`appbroker` and `updater` run with more rights and can stay. While the agent runs, the app offers a button at the foot of its window that ends it and writes the settings again;
it never does so by itself.

## Tried on hardware

**2026-12-30:** the maintainer reports Windows 11 fully tested and working. The notes below are the record of the earlier,
itemised runs; what they list as not tried has not been written up since.

On Windows 11 with an MX Master 3 and an MX Mechanical, both over Bluetooth:

- Read: battery, DPI, SmartShift, backlight, Easy-Switch names, disabled keys.
- Written and read back: DPI, SmartShift, backlight, disabled keys, wheel direction, reset to defaults.
- Pressed: middle, back (with a left and a right gesture), forward, top button, thumb wheel, F9.
- In the app: device list, installed programs, ring shortcut and pop-up, an application profile switching DPI.
- In the app, by hand: the forward button set to Volume up.

Not confirmed by the helper's log: the thumb (gesture) button, which no run recorded, and opening the ring from a
mouse button. The thumb wheel reports both ways, but which way is "right" has not been checked against a log.

Not tried: Bolt and Unifying receivers (pairing, unpairing), USB cables, Insert/Home/End/Page remapping by hand,
sleep and resume, the tray menu.

Since then: the build installs and starts, and Flow has been paired with a Linux computer from scratch and has moved
the Windows computer's monitors (2026-12-29).

## Checks

`npm run check` runs on both. On Windows two tests of Linux desktop entries are skipped. In `native/hidpp-helper`,
`cargo test -- --ignored windows_sees` types a real right Ctrl to check injection.
