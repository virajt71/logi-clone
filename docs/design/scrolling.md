# Scrolling

How the two wheels of the MX Master 3 are read and scaled.

## Settings

| Setting | Range | Default | What it does |
| --- | --- | --- | --- |
| Wheel Speed | 0 to 100 | 50 | Multiplies each turn by `5^((speed - 50) / 50)`: 0.2x, 1x, 5x |
| Acceleration | on, off | on | Up to 4x more for a fast spin, from 8 notches a second, full at 40 |
| Smooth scrolling | on, off | on | On sends fine steps; off sends whole notches |
| Thumb wheel Speed | 0 to 100 | 50 | The same factor, for sideways scrolling and for action steps |

SmartShift sensitivity defaults to 80, and is written to the mouse even when nothing has been set.

Settings are kept per application. Where the desktop has its own scroll speed, that applies on top.

## Main wheel

The mouse reports 15 fine steps a notch.

With acceleration on by default, the main wheel is taken over unless every one of these is turned back.

- **Linux:** the kernel already turns these into high-resolution wheel events. While a wheel setting is not at its
  default, the helper takes the mouse's input device over and scales the events on their way through
  (`platform/linux/hook.rs`). Notches are rebuilt from the fine steps.
- **Windows:** the mouse is told to report the wheel over HID++ (`0x2121`), and the helper sends scaled wheel input.

## Thumb wheel

Read over HID++ (`0x2150`) on both systems: 120 steps a turn, against 18 from its plain input. With an action
assigned, one go of it takes this much turning at speed 50, and less at a higher speed:

| Action | Part of a turn |
| --- | --- |
| Volume | 1/18 |
| Zoom and others | 1/9 |
| Tabs | 1/6 |

The arithmetic for both wheels is in `native/hidpp-helper/src/scroll.rs`, with its tests. The wheels are taken again
if the mouse drops them, as after a reconnection.

## Untried

The Windows parts have not been run on a PC, and the default settings use them.
