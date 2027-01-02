# macOS device helper: plan

Status: approved. Both stages built; not tried on a real device.

## Intent

The Mac build of Tactile runs only against `scripts/fake-helper.mjs`. This adds a macOS backend to
`native/hidpp-helper` and ships it in the app, so that it controls a real MX Master 3 and MX Mechanical.

**Goals:** the helper builds and passes its tests on macOS, is inside the `dmg`, and does what the two stages list.

**Not in scope:** Flow between computers, the shared clipboard, Spotlight, the Actions Ring shortcut, Intel Macs,
a Developer ID signature and notarization.

**Must not happen:** a mouse button or key that stops working because the helper took it and cannot send
anything in its place. Linux and Windows behaviour must not change.

**No hardware is available.** Nothing here is proven against a real device until someone tries it on a Mac.

## Approaches

| Approach | Trade-off |
| --- | --- |
| **Like Windows (chosen):** the mouse reports its buttons and wheels over HID++; a CGEventTap catches Insert, Home, End and Page up/down | Little code of its own. A remap of those five keys applies to every keyboard |
| Like Linux: seize the devices and resend their input | Can tell keyboards apart, but needs a virtual input driver and Apple's approval for it |

Delivery is in **two stages** (chosen over one), so that a real device can prove the connection before remapping
is built on it.

## Stage 1: connect and set up devices

Shows devices and battery; sets pointer speed, scroll direction, SmartShift, wheel mode, backlight, disabled keys,
F keys and OS layout; pairs and unpairs on a receiver. Needs **Input Monitoring** only.

| Part | Work |
| --- | --- |
| `platform/macos/transport.rs` | Open through hidapi with `macos-shared-device`, so that a keyboard is not seized. Short reports are sent as long ones where there is no short collection (Bluetooth), as on Windows |
| `hidpp/device.rs`, `pairing.rs` | Which HID entries to ask (vendor pages `0xFF00` and `0xFF43`, one per path), and which receivers are plugged in |
| `platform/macos/inject.rs`, `hook.rs` | Stubs. **Nothing is diverted in stage 1**, so every button and wheel keeps its usual job |
| `keys.rs`, `main.rs`, `cache.rs`, `engine/` | macOS branches; the cache goes in `~/Library/Caches/Tactile` |
| Permission | Ask for Input Monitoring. While refused, say so on the home screen with where to allow it, not "udev rule" |
| App | Do not start the Linux window watcher on macOS. Say that remapping is not available yet |
| Packaging | `dist:mac` builds the helper, puts it and its licence in the app and signs it |
| CI | Add `macos-latest` to the check matrix |

## Stage 2: remapping and per-app profiles

Needs **Accessibility** as well.

| Part | Work |
| --- | --- |
| Buttons, gestures, wheels | Use the paths Windows uses (`engine/apply.rs`: `set_mouse_buttons`, `set_wheel`, `set_thumb_wheel`) |
| `inject.rs` | CGEvent keys, clicks and scrolling; media, volume and brightness keys as system events; pointer placement |
| `actions.rs` | Mac shortcuts: Command for copy and paste, Control with arrows for desktops and Mission Control |
| `hook.rs` | Event tap for the five navigation keys, ignoring events the helper sent |
| `focus.rs` | The application owning the front window, checked every 300 ms; no window titles are read |
| App | Match profiles to Mac applications in `/Applications`; grey out actions macOS has no way to do |

Expected to be unavailable: Insert as an output, snapping and maximizing windows, microphone mute.

## Testing without hardware

- The existing tests with the fake port run on macOS.
- New unit tests for which entries are asked, key codes, action shortcuts and what is diverted in each stage.
- `hidpp-helper --probe` runs and reports no devices.
- The built app starts the bundled helper and stays up.

Unverified until real hardware: opening a device, receiver pairing, Bluetooth, the permission prompts, every
injected key and click, scroll feel, and the event tap.

## Risks

- The ad-hoc signature changes with each build, so macOS may ask for the permissions again.
- The permissions are expected to be listed under Tactile, not under the helper. Untested.
- Linux and Windows cannot be compiled here. CI checks them once the branch is pushed.

## Before building

Rust is not installed. It would be installed with `rustup` (stable, with `rustfmt` and `clippy`) in your home folder.

## Stage 1 tasks

1. Install Rust; run the helper's checks to see what fails on macOS.
2. `platform/macos/{mod,transport,inject,hook}.rs`, and `cfg` branches in `keys.rs` and `main.rs`.
3. Discovery (`hidpp/device.rs`, `pairing.rs`), cache folder, diverting nothing, permission and problem messages. Test first.
4. App: no Linux window watcher on macOS; say that remapping is not available yet. Test first.
5. Bundle and sign the helper in `dist:mac`; add `macos-latest` to CI.
6. `npm run check`, build the `dmg`, launch with the real helper.
