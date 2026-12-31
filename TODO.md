# To do

## Try on real hardware

On 2026-12-30 the maintainer reported Arch Linux with KDE Plasma and Windows 11 fully tested and working. The items
below were not recorded one by one.

- [ ] Windows: work through [docs/plans/windows-test-plan.md](docs/plans/windows-test-plan.md).
- [ ] Linux: pair a device to a receiver under the narrowed udev rule.
- [ ] Windows: check the installer's shortcuts and uninstalling.
- [ ] Windows: thumb button, opening the ring from a mouse button, thumb wheel direction.
- [ ] Windows: wheel speed, acceleration and sideways scrolling are built but untried on a PC.
- [ ] Windows: Bolt and Unifying receivers, USB cables, Insert/Home/End/Page remapping, sleep and resume, tray menu.
- [ ] After the reliability work: remap, gesture, ring, profile switch, Flow crossing and a sleeping keyboard with the helper's per-device threads.
- [ ] After the reliability work: the problems line and greyed actions on screen; `kwin_wayland --replace` brings the KDE features back.
- [ ] Record HID++ traces from the MX Master 3 and MX Mechanical, scrubbed, and add replay tests.
- [ ] Review the machine translations of "Not available on this system".

## Build

- [ ] Spotlight Effects on Linux with X11 and other desktops (`docs/plans/spotlight-plan.md`).
- [ ] Spotlight's magnifier: try on Windows (the picture's alignment at 100 % and 150 % scaling) and with the real button.
- [ ] Spotlight Effects on KDE Wayland: try with the real button, over a full-screen slideshow.
- [ ] A working "Check for update".
- [ ] Ring shortcut, application profiles and monitor moving on desktops other than KDE.
- [ ] Sign the Windows executables; optionally start with Windows.

## Before publishing

- [ ] Say how to report security problems (a `SECURITY.md` with a private contact).
- [x] See the CI workflow (`.github/workflows/ci.yml`) pass on Linux and Windows.

## Not started

- [ ] macOS: helper, app, permissions, packaging and signing.
- [ ] Android: find out whether HID++ and remapping are possible from an app before writing code.
