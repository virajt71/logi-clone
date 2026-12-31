# Spotlight Effects: plan

**Status (2026-12-30): built for Windows and KDE Wayland; Magnify added later as a live lens.** Written on `feature/spotlight`, from
`origin/main` at `45f1cc1`. Section 8 has the detail; section 2 describes the project before this work. Left to do:
Magnify, X11 and other desktops.

## Magnify

Built as a third effect: a live round lens drawn **beside** the pointer, so that it never captures itself. That
replaces options A to C in section 3. Linux asks KWin for the square under the pointer about 30 times a second
(`ScreenShot2.CaptureArea`, allowed by the packaged `tactile-lens.desktop`); Windows reads a screen stream in the
overlay window. Both place the lens by the same rule (`lensPlace`, `lens_place`). Not yet tried on Windows.

## 1. What it is

A button action. While the button is held, an effect is drawn on screen around the pointer and follows it.
The app underneath is not changed.

| Behaviour (mice) | Source |
| --- | --- |
| Assign "Spotlight Effects" to a mouse button, then tick one or more effects | [mice article], [overview] |
| Press and hold shows the effect; moving the mouse moves it | [mice article] |
| With several effects ticked, double-click and hold switches to the next; keep the mouse still while double-clicking | [mice article] |
| Highlight is ticked by default; Magnify and Digital Laser are not | [mice article] |
| On a video call, others see it only if the whole screen is shared | [mice article] |

Effects and their settings, as observed in Options+ (`docs/reference/ui-reference.md`, Update 23):

| Effect | What it does | Settings (default) |
| --- | --- | --- |
| Highlight | Darkens the screen except a circle at the pointer | Contrast (80 %), Size (43 %) |
| Magnify | Enlarges what is inside a circle at the pointer | Color, Size (43 %) |
| Laser | A coloured dot in place of a laser pointer | Color (red), Size (12 %) |

The panel also shows the hint "Press and hold the mouse button to move the on-screen pointer effects. While keeping
the device steady, double-click to toggle between multiple effects." The action is offered for the wheel, top,
forward and back buttons.

**Not part of this plan.** The presentation remotes add freeze on release, cursor control, timers with vibration
([remote article]), and newer ones a rectangle highlight and annotation. None is described for mice.

**Not published anywhere I found:** slider ranges, what a percentage means in pixels, the magnification factor,
double-click timing, and behaviour with several monitors. Section 6 covers how to settle these.

[mice article]: https://support.logi.com/hc/en-us/articles/24317100551447-Spotlight-Effects-for-Mice-using-Logi-Options
[overview]: https://support.logi.com/hc/en-gb/articles/1500006416522-What-is-Logi-Options-what-features-does-it-include-and-how-do-I-set-up-configure-and-troubleshoot-it
[remote article]: https://support.logi.com/hc/en-us/articles/360023265514-Use-Logi-Options-App-with-the-Spotlight-Presentation-Remote

## 2. What the project has today

- "Spotlight Effects" is already listed (`shared/catalog/buttons.ts`), translated and has an icon.
- It does nothing: `ACTIONS` in `electron/devices/config.ts` has no entry, so the button keeps its own function.
- Middle, back, forward and thumb buttons already report press and release (`engine.rs`, `press`).
  The top button is turned into an instant press and release; the release is detected in `hidpp/mod.rs` but not sent.
- The Actions Ring is the model for "helper asks, Electron shows a window" (`main.rs` `ring` message,
  `electron/ring/popup.ts`).
- `electron/flow-engine/pointer.ts` already follows the pointer: polling on Windows and X11, KWin on KDE Wayland.
- There are no effect settings, overlay window or screen capture.

## 3. Design

```
button down/up -> hidpp-helper -> {"type":"spotlight","down":true|false} -> Electron main
main: gesture state (which effect) + pointer polling -> overlay window per display (draws the effect)
settings page -> saved settings -> main
```

**Helper.** New action id `spotlight`, giving `Output::Spotlight`. `press` sends a message on down and on up
instead of typing anything. Add `ModeShiftUp` for the top button. A release must also be sent when the device
disconnects, the binding changes while held, or the helper is stopping.

**Main process** (`electron/spotlight/`):

- `state.ts`, pure and unit tested: press shows the current effect, release hides it. A press soon after a short
  press, with the pointer nearly still, moves to the next ticked effect. Proposed limits: 400 ms and 10 px.
- `overlay.ts`: one transparent, frameless, always-on-top, click-through, unfocusable window per display, created
  ahead of time and kept hidden so that showing is instant. Rebuilt when displays change.
- Poll the pointer about 60 times a second only while the button is held.

**Overlay page** (`src/screens/spotlight/`, `#spotlight` route like `#ring`):

- Highlight: black layer with a soft circular hole. Contrast is its opacity. Other displays are dimmed evenly.
- Laser: a dot with a glow.
- Magnify: see below.

**Magnify** is the hard part, because a live picture of the screen under the circle would include the circle.

| Option | Good | Bad |
| --- | --- | --- |
| A. One still picture taken at press (`desktopCapturer`) | Simple, same code on Windows and X11, visible in screen sharing | Video and animation freeze inside the circle; a delay at press |
| B. Live capture with the overlay excluded (`setContentProtection`) | Live | The overlay also disappears from screen sharing, which defeats presenting |
| C. Windows Magnification API in the helper | Live, can exclude one window from its own view | Windows only, much more native code |

Recommendation: A first, accepting that the circle appears about a quarter of a second after the press (section 7);
C later only if that delay or the frozen picture is a problem. The capture stays
in memory, is never written or sent, and is dropped on release. Permission is granted to the overlay page only;
`main.ts` otherwise keeps refusing everything but clipboard writes.

**Settings.** In `ActionPicker.tsx`, choosing the action shows three rows (checkbox, name, expand) with the sliders
above and a small drawn preview. Keep text short and translate it in `src/i18n/lang/`. At least one effect stays
ticked. Saved as `spotlight` in `SavedSettings` (`shared/devices.ts`), one set for all buttons and applications,
and included in settings export and import.

Proposed meaning of the percentages (ours, to be checked against Options+): Size is the circle's diameter as
5 to 50 % of the display height (dot: 0.5 to 5 %); Contrast is the darkness from 0 to 100 %; magnification fixed at 2x.

**Never stuck on screen.** The overlay also closes on helper exit, lock, sleep, display change and after five
minutes. While it shows, Flow does not hand the pointer to the other computer.

## 4. Scope

- **Windows first.** It is where the pointer position and overlay windows are straightforward.
- **Linux:** KDE Wayland is the real risk. An app there cannot place its own window or read the pointer, so it
  needs the KWin script (as the ring does) to cover each display, and click-through has to be proven. Magnify would
  need the screen-capture portal. Until that works, the action must stay inert on Linux, not half work.
- **Keys and thumb button:** the helper path allows them. Offer it on mouse buttons first. It needs holding, so it
  must not be offered as a gesture direction.

## 5. Steps

| # | Step | Done when |
| --- | --- | --- |
| 0 | (run on one display, see section 7) Two throwaway spikes on Windows: click-through overlay on two displays with different scaling; still capture for Magnify | Clicks pass through, the circle sits on the pointer on both displays, capture delay is measured |
| 1 | Helper: action, down/up messages, top-button release | Rust tests for each button, disconnect and rebinding; a held button logs one down and one up |
| 2 | Config mapping and state machine | `config.test.ts` and `state.test.ts` cover hold, release, double-click, moved too far |
| 3 | Overlay with Highlight and Laser | Held button shows it, release removes it, nothing steals focus |
| 4 | Settings panel, saving, translations, export/import | Changes apply to the next press and survive a restart |
| 5 | Magnify | Picture is aligned at 100 % and 150 % scaling |
| 6 | Double-click switching with two or three effects | Works on the real mouse without false switches |
| 7 | Edge cases, docs (`design/windows.md`, `README.md`, `TODO.md`), installer | `npm run check` and the manual list below pass |
| 8 | Linux (KDE Wayland) as its own piece of work | Same manual list on the Arch machine |

Steps 1 to 4 already give a usable feature.

**Manual list:** each button; two displays; full-screen slideshow (PowerPoint, browser, PDF); sharing the whole
screen in a call; unplugging the receiver while held; lock and sleep while held; per-application assignment.

**Known limits expected:** not shown over exclusive full-screen games or Windows' own permission prompts;
protected video may capture as black in Magnify.

## 6. To decide or observe before building

Decisions (my suggestion in brackets):

1. Still picture for Magnify (yes, first).
2. Windows first, Linux later (yes).
3. One set of effect settings for all buttons and applications (yes).

Worth checking in Options+ on this PC, about five minutes, to replace the guesses above. Options+ takes over the
buttons while it runs, so quit it afterwards from Tactile:

- Slider limits, and how large the circles are at the defaults.
- What a short single click shows.
- Whether the effect chosen by double-click is remembered for the next press.
- What the second display looks like during Highlight.
- What Magnify's color changes (assumed: the circle's rim) and whether video keeps moving inside it.

## 7. Prototype results (2026-12-30)

One display, 2736 x 1824 at 200 % scaling, Electron from this repository. The prototype code was thrown away.

| Checked | Result |
| --- | --- |
| Overlay size | Covered exactly the display asked for |
| Position | Five test dots were captured exactly where placed (0 px off) |
| Click-through | Windows reported the window underneath at all five points (no real click was sent) |
| Focus | The foreground window did not change |
| First show, window already loading its page | 171 ms |
| Redrawing at the pointer's position | 61 per second |
| Still picture with `desktopCapturer` | 217 to 300 ms, the same at smaller picture sizes |
| First frame of a new video stream | 490 to 760 ms |
| Screen copy with GDI, timed from PowerShell, picture not handed to the app | 70 to 125 ms |

- The overlay approach holds. Keeping the window loaded ahead of time is still worth it.
- A new stream per press is too slow. A GDI or DXGI copy in the helper would cut the delay, but the picture then has
  to get to the overlay; measure that before choosing it.
- **Not tested:** two displays, different scaling between displays, full-screen slideshows, and a moving pointer
  (the redraw loop ran at wherever the pointer was).

## 8. Status

Built (Windows): hold detection for every button and key, Highlight or Laser (one at a time), their
settings, saving and export/import. Changes show while the button is held, and Reset puts the sliders back. On X11 and other desktops the action still leaves the button alone.

Built (KDE Wayland): Electron there takes the keyboard with any window it shows and is not allowed to size it
to each monitor, so `hidpp-helper --spotlight` draws layer-shell surfaces (`platform/linux/spotlight.rs`)
and a KWin script reports the pointer (`electron/spotlight/wayland.ts`). Their namespace is `desktop`, or a
forced blur effect blurs the screen behind them. Checked on three monitors, one portrait: each covered
exactly, above panels, focus unchanged. Not checked: the real button, a slideshow, fractional scaling.

Where it differs from the design above: the settings have no preview; only one effect can be on, so there is no
double-click switching; the laser colour is picked from a spectrum bar.

Checked: unit tests; the built overlay driven by a script on one display (dims while held, dot at the pointer,
gone on release); the settings panel in the app.

Confirmed by the user in the installed app: it works with the real mouse button.

Not checked: two displays, a full-screen slideshow, unplugging or
locking while held.
