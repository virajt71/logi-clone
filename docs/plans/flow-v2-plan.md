# Flow v2: screen, pairing, keyboard follow and clipboard

**Status (2026-12-30): mostly built.** Written 2026-12-28 against `feature/flow` at `cbe9965`.

| Section | State |
| --- | --- |
| 2. Flow screen | Built, with the on/off switch; no last-seen time |
| 3. Pairing and trust | Six-digit code on both sides, with protection against a machine in between |
| 4. Keyboard follows the mouse | Built. A held key stops the crossing at once (no 800 ms wait) and there is no "don't cross" setting |
| 5. Clipboard | Replaced by [flow-share-plan.md](flow-share-plan.md), which is built |
| Test step in setup | Not built |

It builds on [flow-handoff-plan.md](flow-handoff-plan.md) and [flow-protocol.md](../design/flow-protocol.md).

## 0. Summary

| Area | Recommendation |
|---|---|
| Screen | The arrangement is the page. Control, connection and clipboard are shown as three separate things. |
| Pairing | One session: start on A, **Allow** once on B, type B's code into A. Uses a password-authenticated key exchange (PAKE). |
| Keyboard | Follows by hardware Easy-Switch: keyboard first, then mouse. Anything left behind is pulled after the mouse. Never forwarded in software without being asked. |
| Clipboard | Plain text, sent with the handoff to the destination only. Off until enabled per computer. |
| First | Fix the current crossing failure, prove the keyboard can be switched, and fix the pairing code weakness. |

## 1. Current state

### 1.1 What exists

- Discovery by UDP beacon (47801), mutual TLS 1.3 WebSocket (47800), certificate fingerprints pinned.
- Screens of both computers, draggable arrangement, partial edge overlap, 150 ms push to cross, pointer placed on
  the destination before the mouse switches, one second ignore window against bounce-back.
- Mouse channel per computer learned automatically; manual **Send mouse** as fallback.
- Nothing for the keyboard or clipboard. No pause, no per-computer permissions.

### 1.2 Verified, and not

| Item | State |
|---|---|
| Mouse switches by software from Linux to Windows | Verified on hardware (one run) |
| KDE edge detection and pointer placement | Verified live, against a stand-in computer, switch faked |
| Edge crossing between the two real computers | Works (reported by the user, 2026-12-28), see F1 |
| Windows edge code | Not verified |
| Mouse switched by software from Windows | Not verified |
| Keyboard: ChangeHost present, 3 channels, currently channel 2 here | Verified, read-only, Bolt |
| Keyboard: all three channels paired (two Bluetooth, one Bolt) | Verified, read-only (HostsInfo) |
| Keyboard switched by software from Linux to Windows | Verified on hardware (one run, 2026-12-28) |
| Keyboard Easy-Switch names readable on Windows over Bluetooth | Recorded in [windows.md](../design/windows.md) |

### 1.3 Findings

- **F1. Crossing failed, now works.** The Linux log showed `not crossed: The other computer did not answer`
  three times; after the Windows side was updated the user reports it works (cause not confirmed). The protocol
  still has no version or capability exchange, so the app cannot say when the other side is too old.
- **F2. The pairing code can be forged.** The host sends its nonce after seeing the guest's
  (`onHandshake` in `electron/flow-engine/network.ts`). A machine in the middle can pick its nonce towards one side
  by trial until the 6-digit code matches the other side; about a million hashes. Fix before adding clipboard.
- **F3. Pairing prompts can arrive at any time.** Once any computer is paired the server always listens, and any
  machine on the network can open a code dialog.
- **F4. Trust can end up one-sided.** Each side pins when it sees both decisions; if the link drops between them,
  one side is pinned and the other is not. **Forget** also only forgets locally. Both end in the "Forget this
  computer on both sides" error.
- **F5. A paired computer is fully trusted.** It may move the pointer at any time, whether or not it has the mouse.
- **F6. The keyboard's unit id is stored among the mouse channels** (`channels.json`). Only mice are meant to be
  written there. Cause unknown; per-device mapping must not be built on it until explained.
- **F7. Arrival is never confirmed.** The source treats "device stopped answering" as success.
- **F8. Full-screen programs are not excluded** from crossing.

### 1.4 The pairing flow today

| # | Machine | Action | What it does | Needed? |
|---|---|---|---|---|
| 1 | A | Setup Flow | Shows instructions | No |
| 2 | A | Continue | Starts listening and beaconing | Only because discovery is off until asked |
| 3 | B | Setup Flow | Same on B | No |
| 4 | B | Continue | Makes B visible | No, if B can be found passively |
| 5 | A | Pair | Chooses the peer | **Yes** |
| 6 | A | Codes match | A trusts B | Verification, shown as an approval |
| 7 | B | Codes match | B trusts A | **Yes**, this is the authorization |

Seven actions, three of which read as approving the same connection (5, 6, 7). If both users press **Pair** at
once, one attempt fails as busy.

## 2. Flow screen

### 2.1 Rules

- The arrangement fills the page. Computer cards sit under it; settings are on the card, not on a second page.
- Per computer, three independent indicators, each with text and not colour alone:
  **Connection** (Connected, Offline, Needs update, Not trusted), **Control** (Has mouse, Has keyboard),
  **Clipboard** (Sync on, Off, Send only, Receive only, Unavailable: reason).
- A lit edge means crossing will work now. A dashed edge means arranged but disabled, with the reason beside it.
  Only the overlapping stretch is lit, labelled with the screen names. Unlit edges do nothing.
- No Send button, held button or prompt in normal use. **Move mouse here** stays in the card menu as recovery.
- One page-level switch: **Flow on/off**. Off stops crossing and clipboard, and keeps trust and layout.
- Dragging and the current arrow keys (Shift for a whole side) stay. Status changes are announced politely.

### 2.2 Wireframes

Empty:

```
 Flow                                                      [ On ]
 ┌───────────────────────────────────────────────────────────────┐
 │        ┌──────────┐┌──────────────┐                            │
 │        │ Laptop   ││ Ultrawide    │      This computer         │
 │        └──────────┘└──────────────┘                            │
 └───────────────────────────────────────────────────────────────┘
   Use one mouse and keyboard on two computers.
                      [  ADD COMPUTER  ]
   On the other computer, open Logi Clone on the same network.
```

Pairing, starting computer (A):

```
 Add a computer                                          [Cancel]
  Nearby:  ● DESKTOP-WIN   192.168.1.40      (selected)
  ───────────────────────────────────────────────
  Press Allow on DESKTOP-WIN, then type the code it shows:
                     [ _ _ _  _ _ _ ]
  Expires in 0:52
```

Pairing, receiving computer (B), one dialog:

```
 linux-box (192.168.1.20) wants to use one mouse with this computer
      [ Allow ]     [ Don't allow ]
 then:  Type this code on linux-box:   481 206        [Cancel]
        [ ] Also share the clipboard with it
```

Connected:

```
 Flow                                                      [ On ]
 ┌───────────────────────────────────────────────────────────────┐
 │        ┌──────────┐┌──────────────┐┏━━━━━━━━━━┓                │
 │        │ Laptop   ││ Ultrawide    ┃┃ WINDOWS  ┃                │
 │        └──────────┘└──────────────┘┗━━━━━━━━━━┛                │
 └───────────────────────────────────────────────────────────────┘
  Right edge of Ultrawide ↔ left edge of WINDOWS (rows 42–1080)

  THIS COMPUTER        ● has mouse   ● has keyboard
  DESKTOP-WIN   Connected      Clipboard: sync on [▾]     [ ⋯ ]
                                     ⋯ = Move mouse here · Remove
```

Offline:

```
 │   ... │ Ultrawide    ╎╎ WINDOWS (grey)                          │
  Edge disabled: DESKTOP-WIN is offline.
  DESKTOP-WIN   Offline, last seen 14:02   Clipboard: unavailable (offline)
                [Try now]  [ ⋯ ]
```

Mouse can switch, keyboard cannot:

```
  Edge enabled for: mouse only
  ⚠ The keyboard will stay on THIS COMPUTER. Typing goes here.
    DESKTOP-WIN has not seen this keyboard. Press its Easy-Switch key for that
    computer, then the key to come back.                  [Why?]
  If the keyboard can't follow: (•) move the mouse anyway  ( ) don't cross
```

Error, after a failed crossing (inline, not a dialog):

```
  ⚠ Didn't cross: DESKTOP-WIN needs a newer version of Logi Clone.
    Mouse and keyboard are still here.                  [Dismiss]
```

Other error texts: "did not answer", "a mouse button or key is held", "the mouse refused to switch",
"the mouse left but did not arrive: press its Easy-Switch button".

## 3. Pairing and trust

### 3.1 First time

| # | Where | User action | Behind it |
|---|---|---|---|
| 1 | A | Add computer | A sends a directed query; running apps answer. No unsolicited beacon needed from new machines. |
| 2 | A | Choose B | A opens TLS and sends a pairing request. B shows the dialog. |
| 3 | B | Allow | B generates a 6-digit code, valid 60 s. |
| 4 | A | Type the code | PAKE over the code, binding both certificate fingerprints. Both sides then commit trust together. |

**Four actions, one approval.** The code verifies both directions: A proves the person read B's screen, and a
machine in the middle cannot complete the exchange without guessing it (one try per attempt).

Commit is two-step (`trust.prepare`, `trust.commit`) so F4 cannot happen; an unfinished pin expires.

**Decided (2026-12-28): the typed code, with PAKE.** It needs a vetted library (candidate: a Rust SPAKE2 or
CPace crate in the helper; its audit status must be checked first). Choosing the library is the first task of
phase 1; if none is acceptable, come back to this decision before building anything else. The rejected option was
comparing codes with a button on each screen.

### 3.2 Returning computer

Zero actions. Start both apps: they find each other and authenticate by pinned certificate. The same holds after
a reboot, sleep, network change, address change, app update, and for every edge crossing.

### 3.3 Outcomes

| Case | B sees | A sees |
|---|---|---|
| Expires (60 s) | Dialog closes: "Request expired" | "No answer. Try again." |
| Declined | Closes | "DESKTOP-WIN declined." That A is ignored for 5 minutes. |
| Wrong code | "Wrong code entered" and a new attempt needed | Same; three failures end the session |
| Unwanted request | Don't allow (name and address shown) | n/a |
| Chose the wrong computer | Its owner declines or ignores | Cancel, pick again |
| Second request while one is open | Not shown | "DESKTOP-WIN is busy" |

A computer that is not in **Add computer** can still receive a request, but only as one quiet notification, rate
limited, and only while Flow is on.

### 3.4 When fresh approval is needed

The peer was removed on either side; its certificate changed (reinstall, deleted app data): show "identity
changed", keep it blocked, offer **Remove and add again**; this computer's own data was reset. Never for a changed
name or address. **Remove** sends `trust.revoke`; if the peer is offline it is told at the next connection.

### 3.5 Trust is not permission

`trusted.json` holds identity only. `permissions.json` holds, per peer: input handoff (on/off) and clipboard
(off / send / receive / both). Changing a permission never touches trust and takes effect without reconnecting.
Each side enforces its own settings; the effective direction is what both allow. Only a peer with input permission
may send `handoff.*`, and only the computer that has the mouse may start one (F5).

## 4. Keyboard follows the mouse

### 4.1 Capabilities

| Device and connection | Read channels | Switch by software |
|---|---|---|
| MX Master 3, Unifying, from Linux | Verified | Verified once |
| MX Master 3, Bluetooth, from Windows | Assumed | Not verified |
| MX Mechanical, Bolt, from Linux | Verified | Verified once |
| MX Mechanical, Bluetooth, from Windows | Names verified | Assumed |
| Any other model | Ask the device for `0x1814` | Trusted only after a successful test |

First keyboard test (2026-12-28): one `setCurrentHost(0)` from Linux over Bolt, temporary script. It stopped
answering within 0.3 s, typed on Windows (Bluetooth) straight away (reported, not timed), and returned by its
Easy-Switch key with the receiver's link notice. A keyboard left idle answered the first question with "unreachable":
ask again before switching. Windows is its channel 1; the mouse's channel for Windows is also 1.

Support is detected per device and connection, never from a model list, and marked **tested** only after one
round trip in setup.

### 4.2 Mapping

- Each computer reports, for each device it can see, `{unit id, kind, host index}`. Nobody types a number.
- Mouse and keyboard are stored separately; their numbers may differ.
- A computer that has never seen the keyboard has no mapping: "mouse only" for that computer.
- The keyboard's HostsInfo says which channels are paired, to warn early. The MX Master 3 has no HostsInfo.
- Setup, per computer: press the mouse button and keyboard key to go there and back once, then **Test**.

### 4.3 Coordinated handoff

```
source (has both)                              destination
 1. push; check: peer connected, permission, no mouse button or key held
 2.  -- handoff.prepare {id, point, units} -->  checks it can place the pointer and knows the units
     <-- handoff.ready {id} -----------------   (pointer placed)
 3. switch KEYBOARD; wait until it stops answering here
 4. switch MOUSE;    wait until it stops answering here
 5.                                            sees each device appear
     <-- handoff.arrived {id, units} --------   sent per device, window 3 s
```

Keyboard first: if it refuses, nothing has moved and the crossing is abandoned. The mouse is the anchor:
**the keyboard follows wherever the mouse ends up**, and only within that 3 s window, so a manual Easy-Switch
press is never overridden.

| Case | Result | Where typing goes | Recovery |
|---|---|---|---|
| Destination offline or not ready | Nothing switches | Source | None needed |
| Keyboard refuses | Abort | Source | None |
| Keyboard left, mouse refuses | Source asks destination to send the keyboard back | Destination until returned | Automatic; else keyboard's Easy-Switch key |
| Mouse arrived, keyboard did not leave | Retry once, then report "mouse only" | Source | Keyboard key |
| Keyboard left but arrived nowhere | Report it | Nowhere | Keyboard key |
| Mouse left but did not arrive | Destination cannot help; report | Destination if the keyboard got there | Mouse button |
| Link drops mid-way | Source keeps what it still has | Wherever the keyboard is | Device buttons |

"Arrived" needs the destination's own sighting of the unit id. Keys typed between leaving and arriving may be
lost (assumption; measure). Expected gap under a second, unmeasured.

### 4.4 Held keys and modifiers

Do not switch while any key is down, including Ctrl, Shift, Alt, Super and diverted top-row keys. Wait up to
800 ms while the pointer stays on the edge; if keys are still down, stay and say why. Before switching, release
anything the helper has pressed virtually, stop any keyboard grab, and on arrival start from "all keys up".
Ctrl-held dragging across computers is therefore not supported.

### 4.5 If the keyboard cannot be switched

Shown as above; never substituted silently.

| Alternative | For | Against |
|---|---|---|
| Move the mouse only (default) | Simple, honest | Typing stays behind |
| Don't cross | Control never splits | No handoff at all |
| Press the keyboard's Easy-Switch key by hand | Real hardware switch | A manual step |
| Software keyboard forwarding (separate opt-in feature) | Works for any keyboard | Sends keystrokes over the network; no secure desktop or elevated windows on Windows; stops if the source sleeps; label it "Forwarding" |

## 5. Clipboard (plain text)

### 5.1 When to send

| | Send on every copy | Send with the handoff |
|---|---|---|
| Paste latency | None | A few ms on a LAN, sent beside `prepare` |
| Exposure | Every copy, to every peer | Only what you carry, only to where you go |
| Manual Easy-Switch | Already there | Needs a pull on arrival |
| Loops and conflicts | Many | Few |

**Recommended: send with the handoff.** The source sends the current text to that destination only, if it changed
since last sent there; crossing never waits for it. After a manual switch, the destination requests it from the
computer that last had the mouse.

### 5.2 Controls

Off by default. Per peer: off, send, receive, both (tick box at pairing, card menu later). Page-level **Pause
clipboard** (15 minutes, or until resumed). Flow off also stops it. Status is always shown.

### 5.3 Conflicts, loops and stale data

- Each computer records when its clipboard last changed. A transfer carries `{handoff id, hash, age in ms}`
  (age, so clocks need not agree).
- Apply only if the incoming copy is newer than the local one, and the local clipboard has not changed since
  `prepare` arrived.
- Remember the hash of what was applied: it is not a local copy and is never sent back to where it came from.
- A transfer arriving more than 5 s after its handoff is dropped. Offline: nothing is queued; the next handoff
  sends what is current then.
- Both changed: the newer copy wins at the next handoff towards the older one. Nothing is merged.

### 5.4 Protection

- The pinned TLS 1.3 link; never UDP, never an unpaired peer, never a third party or relay.
- Text only, limit 1 MiB, chunked (the socket limit is 64 KiB today).
- Held in memory only; not written to disk, settings, crash reports or logs. Logs record size and outcome.
- Skip content marked private: `x-kde-passwordManagerHint` on KDE,
  `ExcludeClipboardContentFromMonitorProcessing` on Windows. On Windows, mark received text to stay out of
  clipboard history and cloud sync. Programs that mark nothing cannot be detected: that is a reason it is off by
  default. Other apps on the destination can read its clipboard as usual.

### 5.5 Platforms

| | How | Limits |
|---|---|---|
| Linux Wayland (KDE) | Data-control protocol from the helper (`ext_data_control_manager_v1` is offered here) | An unfocused app cannot use the normal clipboard (assumed for Electron; verify). GNOME does not offer data-control: show "Unavailable". |
| Linux X11 | XFixes change notices, own the CLIPBOARD selection | Content disappears if the owning app exits; PRIMARY is not synced |
| Windows | `AddClipboardFormatListener`, `CF_UNICODETEXT` | Another program can hold the clipboard open (retry); convert line endings; history may keep copies |

Later, separate decisions: rich text/HTML, images, files.

## 6. Architecture

```
 Electron main                                          Rust helper (per OS)
  trust store · permissions · layout                     devices: list, channel, switch, arrived
  pairing session (state machine)         JSON lines     pointer: place, keys/buttons held
  handoff coordinator (state machine)  <-------------->  clipboard: watch, read, write
  edge trigger · pointer watch
  Flow screen (renderer) sees state only, never clipboard text
```

- **Handoff coordinator**: one state machine for prepare, switch, verify and recover, unit-tested with fake
  devices. It replaces the logic now spread over `handoff`, `sendMouse` and `change_host`.
- **Protocol v2**: `hello` carries `v` and `caps` (`handoff`, `keyboard`, `clipboard`); missing capability shows
  "Needs update" (F1). Messages: `pair.*`, `trust.prepare|commit|revoke`, `devices`, `screens`, `layout`,
  `handoff.prepare|ready|arrived|return|abort`, `clip.offer|data|request`.
- **Who has control** comes from each computer's `devices` report, not from guesses.
- Existing pins carry over. Because of F2, offer (not force) re-pairing once after the upgrade.

## 7. Platform and hardware constraints

| | Linux KDE Wayland | Linux X11 | Windows |
|---|---|---|---|
| Edge detection | KWin script over D-Bus | Poll | Poll |
| Pointer placement | uinput absolute device | Same | `SetCursorPos` |
| Held keys | evdev key state | Same | `GetAsyncKeyState` |
| Not possible | Lock screen | Lock screen | Lock screen, UAC desktop |

GNOME and other Wayland desktops: no edge detection; show it. A host can only command a device connected to it.
Logi Options+ on Windows must be closed or it competes for the devices. Guest Wi-Fi may block discovery.
Firewall: TCP 47800, UDP 47801, private networks only.

## 8. Phases

| Phase | Work | Exit condition |
|---|---|---|
| 0. Prove and unblock | Crossing works (F1); keyboard switches Linux to Windows. Still to do: switch it from Windows; try keys during a switch; explain F6 | Keyboard switching proven or ruled out |
| 1. Protocol and pairing | Choose the PAKE library, versioning, typed-code PAKE, one-session pairing, two-step trust, revoke, permissions store | Section 9 pairing tests pass |
| 2. Screen | New layout, states, control and clipboard indicators, Flow on/off, full-screen rule | Each wireframe state reproducible in a harness |
| 3. Keyboard | Device reports, coordinator, verify and recover | Keyboard tests pass, no split without a notice in 100 crossings |
| 4. Clipboard | Helper clipboard per platform, transfer, controls | Clipboard tests pass; content appears in no file or log |
| 5. Soak | A week of daily use; fix; document | No stranded device |

Phase 1 comes before clipboard: clipboard must not travel on trust that can be forged. If phase 0 rules out
software switching of the keyboard, phase 3 becomes the "mouse only" states of section 4.5.

## 9. Test matrix

Columns: **A→B / B→A** between two Linux computers, **L→W / W→L**. Fill with pass, fail or blocked, with
connection types. There is no second Linux computer: Linux↔Linux runs as two-engine automated tests (marked *A*)
and on hardware (*H*) when one is available. Virtual machines cannot prove Easy-Switch.

| ID | Test | Pass when | A→B | B→A | L→W | W→L |
|---|---|---|---|---|---|---|
| P1 | First pairing, counted | 4 actions, 1 approval dialog | | | | |
| P2 | Restart app, reboot, sleep, new IP | Connected, 0 prompts | | | | |
| P3 | 50 crossings | 0 prompts | | | | |
| P4 | Decline; let expire; wrong code three times | No trust saved on either side | | | | |
| P5 | Request from a third computer | Declined with one press, rate limited | | | | |
| P6 | Drop the link between prepare and commit | Neither side trusted | | | | |
| H1 | Push a fully and a partly aligned edge | Crosses only on the overlap | | | | |
| H2 | Both devices follow (supported hardware) | Both arrive; pointer at matching height; typing lands there | | | | |
| H3 | Modifier or key held, mouse button held | Stays; no stuck key on either side | | | | |
| H4 | Keyboard not paired or not mapped | Mouse only, warning shown | | | | |
| C1 | Copy, cross, Ctrl+V | Text pastes, no other action | | | | |
| C2 | Copy, switch by button, Ctrl+V | Text pastes | | | | |
| C3 | Both clipboards changed; bounce 10 times | Newest wins; no loop | | | | |
| C4 | Unicode, 1 MiB, over limit, line endings | Exact, or refused with a notice | | | | |
| C5 | Password manager copy | Not sent | | | | |
| F1 | Peer offline, asleep, locked | Nothing switches; pointer and typing stay | | | | |
| F2 | Keyboard switch forced to fail | Nothing moves | | | | |
| F3 | Mouse switch forced to fail after keyboard | Keyboard returns by itself | | | | |
| F4 | Network pulled mid-handoff | Notice; device buttons recover | | | | |
| F5 | Remove peer (online, and offline) | Both forget; next connect needs pairing | | | | |
| F6 | Change peer identity | Blocked, explained | | | | |
| F7 | Clipboard off or one-way | Input handoff unaffected; no data sent the disabled way | | | | |
| F8 | Old version on one side | "Needs update", nothing switches | | | | |

How the acceptance criteria are checked: no redundant approvals by P1 and P4; silent reconnect by P2 and P3;
mouse and keyboard together by H1 and H2; paste without a send action by C1 and C2; failures by F1 to F8. Add a
log counter for prompts shown, and a test that searches app data and logs for a unique copied string.

## 10. Decisions needed

Decided: pairing uses a typed code with PAKE (section 3.1). If the keyboard cannot follow, the mouse crosses
anyway and a warning says where typing goes (sections 2.2 and 4.5); "don't cross" stays as a setting.

1. Is the software keyboard fallback wanted at all?
