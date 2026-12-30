# Cursor handoff between computers: design and feasibility plan

**Status (2026-12-30): built and in use.** Pushing the pointer over a screen edge moves the mouse, and the keyboard with
it, between Linux (KDE Plasma) and Windows. The separate "Move mouse" button of phases 1 and 2 was removed once the edge
crossing worked. On KDE Wayland the pointer is read by a KWin script and placed with a uinput device, in place of the
InputCapture portal of section 6; Windows polls the pointer and uses `SetCursorPos`. Other Wayland desktops have no edge
handoff. The sections below are the design as written on 2026-12-28, before any of it was built.

Goal: push the pointer across a chosen screen edge and have the **mouse itself** move to the other
computer's Easy-Switch channel, with the pointer appearing at the matching edge there, and the same
in reverse. Linux to Linux, and Linux to Windows.

Testing scope for now: **Linux and Windows only**, in both directions. There is no second Linux
computer, so Linux to Linux stays in the design but is untested.

## 1. Verdict

**Feasible. Hardware switching is proven in one direction.**

- One command from this Linux host moved the MX Master 3 to the Windows computer (section 1,
  "First switch test"). Commanding the return from Windows is still untested.
- Both computers need a companion app. The source cannot place the pointer on the destination, and
  once the mouse has left, only the destination can send it back.
- Linux Wayland and Windows can both detect an edge and place a pointer, each with limits (section 6).
- The project already has discovery, encrypted pairing and a Flow screen to build on.

### Verified on this machine (read-only queries, 2026-12-28)

| Fact | MX Master 3 (Unifying) | MX Mechanical (Bolt) |
|---|---|---|
| HID++ version | 4.5 | 4.5 |
| `0x1814` ChangeHost | present | present |
| `getHostInfo` | 3 hosts, current index 1 (channel 2) | 3 hosts, current index 1 (channel 2) |
| `0x1815` HostsInfo | **absent** | present, 3 occupied hosts |

Also verified: KDE Plasma 6.8.4 on Wayland, xdg-desktop-portal 1.22.2, `InputCapture` portal
version 2, `RemoteDesktop` portal version 2, two monitors (1920x1080 and 2560x1080 side by side).

Your mouse is currently on **channel 2** for this Linux host, not channel 1 as in the example. The
design never assumes a channel number.

### First switch test (2026-12-28, one run)

Linux (Unifying, channel 2) sent `setCurrentHost(0)` to Windows (channel 1, Bluetooth), from a
temporary script; no app code changed.

- The mouse stopped answering Linux within 0.3 s. No reply and no error came back for the command.
- It moved the Windows pointer almost at once (reported by the user, not timed).
- No "link down" notice was seen from the receiver, so departure has to be detected by asking.
- It returned after the user pressed Easy-Switch. The receiver sent its HID++ connection notice
  (`0x41`, link up) and the mouse reported channel 2 again.
- While the mouse was away the receiver node also carried a report every 10 s with id `0x20` and
  type `0x41`. It is not a connection notice; only report id `0x10` counts.

### Assumptions, not yet verified

| # | Assumption | How it gets settled |
|---|---|---|
| A1 | ~~`setCurrentHost` moves this mouse~~ **Confirmed** over Unifying, one run | T2 repeats it |
| A2 | The command also works over Bluetooth and from Windows (the mouse does *arrive* over Bluetooth) | Phase 1 |
| A3 | A switch takes about a second or less (departure under 0.3 s; arrival not timed) | Phase 1 measurement |
| A4 | The destination notices the arrival (**confirmed** on Linux; Windows open) | Phase 1 |
| A5 | Asking for an unpaired channel leaves the mouse searching until its button is pressed | Phase 0 |
| A6 | A uinput absolute pointer, or the RemoteDesktop portal, can place the pointer on KWin | Phase 3 spike |
| A7 | Windows exposes the mouse's vendor HID collections to a normal user process, even with Logi Options+ installed | Phase 1 probe |

## 2. How the switch works and how support is detected

HID++ 2.0 feature `0x1814` ChangeHost: function 0 reads the number of hosts and the current one
(zero-based); function 1 sets the current one. A successful set normally gets **no reply**, because
the link is already gone. Success is therefore judged by departure and arrival, not by a response.

Detection is by question, never by model list:

1. Ask the device for the index of feature `0x1814` (the existing `find_feature`).
2. Call `getHostInfo`; require at least two hosts.
3. Record the result per device **and per connection** (Unifying, Bolt, Bluetooth, USB), since a
   model's behaviour over one does not prove it over another.
4. Mark it "hardware switching works" only after one round trip has succeeded in setup.

Step 4 is needed because this mouse has no `0x1815`: the app cannot read which channels are paired or
to whom. A wrong mapping would send the mouse to an empty channel, so the mapping must be proven
once before the edge is armed.

Engine work needed: `engine.rs` and `hidpp/` have no ChangeHost support today. Add the feature index
to `HidppClient`, a `host_info` read, a `change_host` write, and a helper request and reply. The
write uses the resend-while-waking path (sending it twice is harmless).

## 3. Proposed architecture

```
 Linux host                                        Linux or Windows host
+--------------------------------+                +--------------------------------+
| Electron app                   |   mutual TLS   | Electron app (tray)            |
|  Flow screen: layout, channels |<-------------->|  Flow screen                   |
|  Flow engine (existing)        |   TCP 47800    |  Flow engine (same TypeScript) |
|  Handoff controller (new)      |                |  Handoff controller            |
+---------------+----------------+                +---------------+----------------+
                | JSON lines                                      | JSON lines
+---------------+----------------+                +---------------+----------------+
| Rust helper                    |                | Rust helper                    |
|  HID++ core (portable)         |                |  HID++ core                    |
|  edge + pointer (per platform) |                |  edge + pointer (Win32)        |
+---------------+----------------+                +---------------+----------------+
                |                                                 |
                +---------------- MX Master 3 --------------------+
                          (connected to one host at a time)
```

- **Handoff controller** (TypeScript, shared): the state machine of section 5. Platform code only
  reports "the pointer is pushing against edge E at fraction f" and accepts "place pointer" and
  "switch to host n".
- **Helper split**: today `main.rs` pulls in `evdev`, `ksni`, `nix` and uinput. Move `hidpp/` into a
  portable crate and gate the rest with `cfg(target_os)`. On Windows, short and long reports are
  separate HID collections, so the protocol layer needs to hold two handles.
- **One decision maker**: only the host that currently has the mouse may start a handoff. That rule
  removes races between peers.

## 4. Discovery, authorization and setup

### Reuse what exists

`electron/flow-engine/` and `docs/design/flow-protocol.md` already provide UDP discovery (47801), mutual
TLS on 47800 with a certificate per computer, a 6-digit code both users confirm, pinned peers and a
1 s ping. Keep it. Needed additions:

- Listen and reconnect to known peers at app start. Today the server starts only when searching or
  connecting, so a restarted computer is unreachable until someone opens Flow.
- Start with the login session, in the tray.
- New message types (below). Unknown types are already ignored, so old versions stay safe.
- A firewall rule on Windows (private network only) and, if used, on Linux for both ports.
- Keep it on the local network: no relay, no internet exposure.

### Configure

1. Install the app on both computers and pair the mouse to each on its own channel (Bluetooth, or a
   receiver per computer).
2. On one computer: Flow > connect, and confirm the same code on both.
3. Each computer reports its own channel by reading `getHostInfo` while the mouse is on it. Nobody
   types a channel number. The user presses the Easy-Switch button once per computer during setup.
4. Drag the computers into position (left, right, above, below), per monitor edge. Only outer edges
   of the desktop can be used. Both sides store the mirrored layout.
5. Press **Test**: one round trip. Only then is the edge armed.

Mapping is stored per mouse (unit id): `peer id -> host index, connection type, edge, verified`.
Re-pairing a channel on the mouse makes the mapping stale: a failed handoff disarms it and asks for a
new test.

### Is a companion app needed on both?

Yes for automatic handoff. Without it the source could still push the mouse away, but nothing would
position the pointer and nothing could bring it back.

## 5. Handoff

### Sequence

```
Source (has the mouse)                       Destination
1. pointer pushes the edge long enough
2. checks: peer link fresh, no button held,
   not locked, not full screen, not cooling
3.  -- handoff.prepare {id, edge, fraction} -->
                                             4. unlocked and able to place pointer?
                                                moves the pointer to the matching spot
   <-- handoff.ready {id} ---------------------
5. ChangeHost(destination's index)
6.                                           sees the mouse arrive
   <-- handoff.arrived {id} -------------------
7. both start a cooldown
```

The destination places the pointer **before** the mouse arrives, so there is no visible jump and no
race with real movement. If no `ready` arrives within 300 ms, nothing is switched.

Position is sent as a fraction (0 to 1) along the shared edge, so different resolutions and scales
line up. The arrival point is a few pixels inside the edge so it does not immediately bounce back.

### Failure and accident handling

| Case | Behaviour |
|---|---|
| Destination offline, asleep or locked | No `ready`: do not switch. Pointer just stops at the edge. One quiet notice, not repeated. |
| Destination refuses (cannot place pointer) | Do not switch; show why. |
| Switch command rejected by the mouse | Mouse still answers on the source: release the pointer, disarm that edge after two failures. |
| Mouse left but never arrived | Neither app can recall it. Source shows "Press the Easy-Switch button to bring the mouse back". Disarm until re-tested. |
| Link drops after `ready`, before the switch | Abort if detected; otherwise the destination's `arrived` never comes and the row above applies. |
| Drag in progress (button held) | Never switch. |
| Brushing the edge by accident | Require continued outward movement for a short time (start at 150 ms, adjustable); ignore corners; cooldown of 1 s after arrival; optional "hold Ctrl" mode. |
| Full-screen app or game | Disarmed by default. |
| Either app crashes | No pointer grab may outlive its process; the mouse keeps working where it is. |
| User presses Easy-Switch by hand | Always allowed. The apps only observe arrival and departure, and never pull the mouse back. |

The important limit: **a host can only command a mouse that is connected to it.** There is no
remote recall. The physical button is the recovery path, and the app must never disable it.

### Keyboard (optional, later)

The MX Mechanical also has ChangeHost, so it could follow the mouse. Switch the keyboard first and
the mouse second, each with its own verified mapping. Its channel numbers need not match the mouse's.
Off by default.

## 6. Edge detection and pointer placement

| | Linux Wayland (KDE) | Linux X11 | Windows |
|---|---|---|---|
| Detect the edge | `InputCapture` portal pointer barriers; `Activated` gives barrier and position | XFixes barriers with XInput2 events | `WH_MOUSE_LL` hook or `GetCursorPos` plus Raw Input |
| Place the pointer | RemoteDesktop portal / libei, or uinput absolute device (A6) | `XWarpPointer` | `SetCursorPos` |
| Permission | Portal prompt; restore token avoids repeats | None | None for normal windows |
| Main limits | Compositor decides when capture happens; release position is only a hint; zones change with monitors | Other pointer grabs; rarely the default session now | Secure desktop and lock screen; elevated windows; slow hooks are silently removed; per-monitor DPI |

Notes:

- **Wayland**: a normal client can neither read nor set the global pointer, so the portal is the
  route. While capture is active the pointer is held at the edge, which suits the prepare/ready wait;
  the app must release it on every exit path. Keyboard input is captured too, so keep it brief.
  Absolute motion through the portal's notify calls needs a screencast stream, which means a screen
  sharing prompt; try libei and uinput first. GNOME and wlroots compositors are out of scope until
  tested.
- **X11**: not the session in use here, so it needs its own test machine or login.
- **Windows**: declare per-monitor DPI awareness v2; keep the hook callback trivial and re-install it
  if it goes quiet; do not try to act on the lock screen or UAC prompts.

## 7. Fallback: software input forwarding

Only for a mouse (or connection) where hardware switching is unavailable or fails verification.

**The mouse stays connected to the original host and its Easy-Switch channel does not change.** The
source captures input and sends it over the network; the destination replays it as synthetic input.

- Linux source: `InputCapture` portal with libei. Windows source: low-level hooks.
- Linux destination: libei or uinput. Windows destination: `SendInput`, which cannot reach elevated
  windows or the secure desktop and does not report that reason.
- Costs: depends on network latency; stops if the source sleeps; destination-side Logitech settings
  do not apply; carries keystrokes if the keyboard follows, so it needs explicit opt-in and an
  emergency release shortcut.
- Label it in the UI as "Forwarding", never as switching.
- Existing tools already do this ([Deskflow](https://github.com/deskflow/deskflow),
  [lan-mouse](https://github.com/feschber/lan-mouse)). Recommending one may be better than building
  our own. Both are GPL, so none of their code goes into this MIT project.

## 8. Phased plan

| Phase | Work | Exit condition |
|---|---|---|
| 0. Prove the switch | Linux to Windows sent and confirmed. Still to do: try an unpaired channel (A5), only with you at the desk. | A1 met. |
| 1. Windows helper | Split the crate; build a Windows probe that reads and sets the host, so the mouse can be sent back to Linux. | Round trip commanded by software from both sides (A2, A4, A7). |
| 2. Windows app and link | Windows build of the app (tray, installer, firewall rule), always-on peers, auto reconnect, layout and channel mapping, `handoff.*` messages, a manual "send mouse to..." button. | Manual round trip from the UI on each computer. |
| 3. Linux to Windows | Portal barriers on Linux, pointer placement on Windows, state machine, safety rules. | Edge handoff Linux to Windows passes the matrix. |
| 4. Windows to Linux | Edge detection on Windows, pointer placement on Linux. | Edge handoff Windows to Linux passes the matrix. |
| 5. Finish | Flow screen wording, failure notices, keyboard follow (optional). | A week of daily use without a stranded mouse. |
| 6. Fallback | Only if wanted: forwarding, per section 7. | Separate approval. |

Unit tests use a fake device and two in-process engines for the state machine; phases 0, 1, 3 and 4
also need the hardware below.

## 9. Physical test matrix

Columns: **L>W** starting on Linux, **W>L** starting on Windows. Leave cells empty until run; record
connection types with every run. Linux to Linux is deferred until a second Linux computer exists;
run the same rows then.

| ID | Scenario | Expected | L>W | W>L |
|---|---|---|---|---|
| T1 | Read host info on each connection type (Unifying, Bolt-side host, Bluetooth, USB) | 3 hosts, correct current index | | |
| T2 | Command switch and return, 20 times | 20/20; median and worst times recorded | | |
| T3 | Edge handoff at top, middle, bottom of the edge | Pointer appears at the matching height | | |
| T4 | Different resolution and scale (100% and 150%), two monitors | Correct fraction, inside the right monitor | | |
| T5 | Destination app closed | No switch, one notice | | |
| T6 | Destination asleep, locked, powered off | No switch | | |
| T7 | Network unplugged just before crossing | No switch | | |
| T8 | Destination channel unpaired or re-paired | Edge disarmed; button recovers the mouse | | |
| T9 | Cross while dragging, or with a button held | No switch | | |
| T10 | Quick brush past the edge; corners | No switch | | |
| T11 | Bounce test: cross, then immediately push back | Cooldown holds, then returns | | |
| T12 | Manual Easy-Switch before, during and after a handoff | Manual choice wins, both apps resync | | |
| T13 | Mouse idle for minutes, then cross | Switches on the first try | | |
| T14 | Full-screen app; elevated window (Windows); UAC and lock screen | No unintended switch, no stuck pointer | | |
| T15 | Kill app or helper mid-handoff | Pointer not trapped, mouse usable | | |
| T16 | Suspend and resume each host; restart one | Reconnects without opening Flow | | |
| T17 | Monitor unplugged and replugged | Barriers rebuilt | | |
| T18 | Remapped buttons and gestures after arrival | Destination's settings apply | | |
| T19 | Keyboard follow (if enabled), one device failing | No split state without a notice | | |
| T20 | Wrong code at pairing; unpaired computer sends messages | Refused | | |

Hardware needed: this Linux computer, the Windows computer, and the mouse paired to both (the
existing receiver on Linux; Bluetooth or a second receiver on Windows).

## 10. Open questions for you

Answered 2026-12-28: both computers are on the same subnet (same Wi-Fi or LAN), so UDP discovery
should find them, and testing is Linux with Windows. Guest Wi-Fi or access-point client isolation can
still block it; check this in phase 2.

1. Answered: the mouse is paired to Windows on channel 1 over Bluetooth; Linux is channel 2 on the
   Unifying receiver.
2. Is Logi Options+ installed on the Windows computer, and may its Flow be turned off (or the app
   closed) while testing?
3. Should the keyboard follow the mouse?
4. Is the software fallback wanted at all, or is "not supported" acceptable?
5. Clipboard and file transfer are **not** in this plan. Should they be a later phase?

## Sources

- [ChangeHost 0x1814](https://openlogi.org/hidpp/features/x1814-change-host),
  [mxswitch](https://github.com/yijieshi/mxswitch) (third-party, behaviour to be confirmed in phase 0)
- [InputCapture portal](https://flatpak.github.io/xdg-desktop-portal/docs/doc-org.freedesktop.portal.InputCapture.html),
  [RemoteDesktop portal](https://flatpak.github.io/xdg-desktop-portal/docs/doc-org.freedesktop.portal.RemoteDesktop.html)
- [LowLevelMouseProc](https://learn.microsoft.com/windows/win32/winmsg/lowlevelmouseproc),
  [SendInput](https://learn.microsoft.com/en-us/windows/win32/api/winuser/nf-winuser-sendinput)
- [Logitech Flow introduction](https://support.logi.com/hc/en-us/articles/360023188134)

X11 and the Windows DPI and HID collection points come from general platform knowledge and are to be
checked when those phases start.
