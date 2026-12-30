# Windows test plan: reliability and architecture update

Branch: `feature/reliability-plan`. CI runs type checks and unit tests on Windows, but **the built app has not been run
on a real Windows computer**, and no device has been tried there. This plan is for that.

## 1. Before you start

- [ ] The branch on GitHub has the latest commits, including the device badge change (no "Unavailable").
- [ ] Node.js 22, Rust with the MSVC toolchain, the Visual Studio C++ build tools and Git are installed.
- [ ] Logi Options+ is quit.
- [ ] If an older Logi Clone has run here, quit it and copy its settings folder. The new version rewrites
      `device-settings.json` in a format that older versions cannot read.

```powershell
Copy-Item -Recurse "$env:APPDATA\logi-options-recreation" "$env:APPDATA\logi-options-recreation.before-test"
```

## 2. Build and install

```powershell
git clone -b feature/reliability-plan https://github.com/virajt71/logi-clone.git
cd logi-clone
npm ci
npm run check
npm run dist:win
```

- [ ] `npm run check` passes.
- [ ] `release\` holds `LogiClone-Setup-<version>.exe` and `LogiClone-Portable-<version>.exe`.
- [ ] Run the Setup exe (SmartScreen: "More info", then "Run anyway"). The app starts and has a tray icon.

For logs, quit the installed app from the tray and run the unpacked build:

```powershell
$env:HIDPP_DEBUG = "1"
& ".\release\win-unpacked\Logi Clone.exe" 2>&1 | Tee-Object app.log
```

## 3. Devices (each device now has its own thread)

| # | Do | Expect | Result |
|---|----|--------|--------|
| D1 | Start with mouse and keyboard on their receivers | Both appear within a few seconds | |
| D2 | Start with them over Bluetooth, then USB cable | Both appear | |
| D3 | Remap a mouse button and a keyboard key, then use them | Both act as set | |
| D4 | Hold the gesture button and move; open the Actions Ring from a button and from the shortcut | Correct action each time | |
| D5 | Switch between two applications that have different profiles | The mapping follows the application | |
| D6 | Turn the thumb wheel; change DPI and SmartShift | Right direction; settings take | |
| D7 | Let the keyboard sleep for 10 minutes, then change the backlight | The change is applied, without "stopped answering" | |
| D8 | Keep using the mouse while the keyboard is waking | The mouse does not stall | |
| D9 | Unplug a receiver, wait, plug it back | Offline, then back, with remaps working | |
| D10 | Sleep the computer and wake it | Devices and remaps return without restarting the app | |
| D11 | Quit from the tray while holding a remapped button | No key or button stays held down | |

## 4. Recovery

| # | Do | Expect | Result |
|---|----|--------|--------|
| R1 | `Stop-Process -Name hidpp-helper -Force` | The helper is back within a few seconds; devices and remaps return | |
| R2 | Do R1 while holding a remapped button | Nothing stays held down | |
| R3 | Do R1 several times in quick succession | Longer waits between restarts, a line on the home screen, which clears after a minute of running | |
| R4 | Switch a device off, then on again after a minute | Offline, then online | |
| R5 | With sharing on, run the command below, then copy text | Sharing works again | |

```powershell
Get-CimInstance Win32_Process -Filter "Name='powershell.exe'" |
  Where-Object CommandLine -like '*-STA -EncodedCommand*' |
  ForEach-Object { Stop-Process -Id $_.ProcessId -Force }
```

## 5. Saved files

Quit the app before each step, and put your copy back afterwards.

| # | Do | Expect | Result |
|---|----|--------|--------|
| S1 | Change a setting and open `device-settings.json` | It starts with `{"version":1,"settings":` | |
| S2 | Start with a settings file from the previous version | All settings are still there | |
| S3 | Replace `device-settings.json` with `{` | The app starts, shows a line about it and keeps a `*.corrupt-<time>` copy | |
| S4 | Replace it with `{"version":99,"settings":{}}` and change a setting | A line says so, and the file is not overwritten | |
| S5 | Replace `flow\identity.json` with `{` | Flow is off and says why; a new identity is not made silently | |

## 6. What the screen says

| # | Do | Expect | Result |
|---|----|--------|--------|
| U1 | Move the mouse to the other computer with Easy-Switch and back, several times | Only "On <computer>", "Offline" or battery and connection. Never "Unavailable" | |
| U1b | Watch the badge while moving a device there and back | It fades from one look to the next, going from "On <computer>" to battery and connection with no "Offline" flash | |
| U2 | Open the action picker | Actions that cannot be done here are greyed | |
| U3 | Use the app in a second language | The new lines read sensibly | |

## 7. Flow between Windows and Linux

Both computers on this branch, ports open (UDP 47801, TCP 47800).

| # | Do | Expect | Result |
|---|----|--------|--------|
| F1 | Pair, or keep an existing pairing | Connected on both | |
| F1b | With two other computers paired, open the Flow page | No "Add computer" button. After removing one, it is back | |
| F2 | Push the pointer across, both ways | Pointer, mouse and keyboard move over | |
| F3 | Copy text, a picture and a file each way | They paste on the other side | |
| F4 | Restart the app on one computer | They reconnect without pairing again | |
| F5 | Sleep one computer and wake it | They reconnect within about a minute | |
| F6 | Turn Wi-Fi off during a large file copy, then on | The copy is reported as failed, not left hanging; it is sent on the next crossing | |
| F7 | Before starting the app, run the command below in another window | A line says the port is in use; after `$l.Stop()` Flow comes up without a restart | |

```powershell
$l = [System.Net.Sockets.TcpListener]::Create(47800); $l.Start()
```

## 8. Installer

- [ ] The Start menu and desktop shortcuts work.
- [ ] Installing over an older version keeps the settings.
- [ ] Uninstalling removes the app and leaves no process running.
- [ ] The portable exe runs without installing.

## Known gaps to watch for

- A device that has stopped answering and whose receiver is then unplugged may stay listed on Windows. Clearing it
  from the list is done on Linux only.
- The line for a receiver that cannot be opened mentions the udev rule, which does not exist on Windows. If you see it,
  note it as a wording bug.

## Reporting a failure

Send the test number, what you saw, `app.log`, and the Windows version. To record the device traffic:

```powershell
$env:HIDPP_RECORD = "$PWD\trace.txt"
```

Traces hold serial numbers and computer names, and logs may hold computer names. Remove them before posting publicly.
