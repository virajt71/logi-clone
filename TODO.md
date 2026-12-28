# To do

## Before merging to main

- [x] On Arch: `npm run check` and `cd packaging/linux/arch && makepkg` pass with the Windows port and the
      per-system folders (2026-12-28).
- [ ] On Arch: install that package (0.1.0-34).
- [ ] On Arch: try remapping, the ring shortcut, application profiles and the tray.

## Windows

- [ ] Run the installer; check the shortcuts and uninstalling.
- [ ] Check the thumb (gesture) button, opening the ring from a mouse button and the thumb wheel's direction.
- [ ] Try Bolt and Unifying receivers (pairing, unpairing) and USB cables.
- [ ] Try Insert, Home, End and Page up/down remapping, sleep and resume, and the tray menu.
- [ ] Sign the executables.
- [ ] Optionally start with Windows.

## Linux

- [ ] Ring shortcut and application profiles on desktops other than KDE.

## Flow

- [ ] Cursor handoff with Easy-Switch: follow the phases in `docs/flow-handoff-plan.md`.

## macOS (not started)

- [ ] Helper: `native/hidpp-helper/src/platform/macos/`.
- [ ] App: `electron/platform/macos/`.
- [ ] Permissions (Input Monitoring, Accessibility), packaging and signing.

## Android (not started)

- [ ] Find out whether HID++ and remapping are possible from an Android app before writing any code.
