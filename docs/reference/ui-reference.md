# Logi Options+ UI Reference and Recreation Plan

Observed in the running app: Logi Options+ 3.10.1050079, Windows 11, MX Master 3 (mouse) and MX Mechanical (keyboard), both over Bluetooth. Review date: 2026-12-18/19.

**Rules for this file**
- Only what was seen on screen, measured from screenshots, or read from the app's own data files is stated as fact. Anything else is marked **not observed**, with the reason, in section 7.
- **Units.** `u` = unit in the 1344×896 screenshot frame; 100 u ≈ 102 CSS px. Sizes marked `≈` were read by eye or from pixel scans and are good to about ±2-3 u.
- **Colors** were sampled from JPEG screenshots (a few levels of error). Hex values are therefore approximate.
- Screenshots are in the `screenshots` folder next to this file (index at the end of section 8).

---

## 1. Overview

**Purpose.** A desktop configuration app for Logitech devices. It shows each connected device, lets the user reassign buttons and keys, tune scroll and pointer behavior, set keyboard backlighting and Easy-Switch, build an "Actions Ring" (a radial action menu), and manage per-app profiles.

**Technology (observed on disk).** An Electron app (`logioptionsplus.exe` with an `app.asar`), plus background processes `logioptionsplus_agent`, `_appbroker`, `_updater`, `LogiPluginService` and `LogiPluginServiceExt`. Device settings are stored in `%LOCALAPPDATA%\LogiOptionsPlus\settings.db` (SQLite, one JSON blob); Actions Ring profiles are files under `%LOCALAPPDATA%\Logi\LogiPluginService\Applications\Loupedeck72\<app>\Profiles\<id>\`.

**Devices seen.** MX Master 3 (BUTTONS, POINT AND SCROLL, FLOW, SETTINGS) and MX Mechanical (KEYS, BACKLIGHTING, EASY-SWITCH, SETTINGS). The Add Device screen also listed a Logi Bolt USB-A receiver (MX Mechanical) and a Logi Unifying receiver (MX Master 3).

**Navigation model**

```
Home (device tiles + top bar)
├─ top bar: ADD DEVICE | Smart Actions | Actions Ring | Account (modal) | gear
├─ Device screen: back arrow + device name + left vertical menu
│    └─ section screen: device image with callouts → right-hand panel
│         (Actions picker, value panel, Easy-Switch, Backlighting…)
├─ Smart Actions (TEMPLATES | MANAGE) → Create editor
├─ Actions Ring (LAYOUT | SETTINGS) → ring editor
│    ├─ profile tabs [global][per-app…][+] → Add New Profile (General | Application | Import)
│    └─ right panel: action browser / plugin list / search
└─ Application Settings: GENERAL, FEEDBACK & SUPPORT, LOGI SERVICES,
   BETA FEATURES, NOTIFICATIONS, PRIVACY & DATA
```

- Every screen below Home has a **back arrow** at top left; no breadcrumbs.
- The home top bar has no Notifications, Logi Voice, Profiles or Logi AI Portal entry on this install.
- **Window.** Only minimize and close controls (top right); no title bar text. Default size ≈ 1194×678 u; resizable by dragging a corner; minimum ≈ 944×540 u (1922×1104 screen px). The size is remembered across a restart.

---

## 2. Design system

### 2.1 Colors (sampled; hex approximate)

| Token | Hex | Where seen |
|---|---|---|
| `bg-app` | `#1A1A1A` | page and canvas background |
| `bg-surface` | `#000000` | right panel header, category rows, list rows, popovers, dialogs, ring labels, filled slot discs |
| `accent` | `#00E5CF` (samples `#00DED0`-`#00F1D0`) | selected menu item, primary buttons, links, slider fill, toggle on, radio on, focus ring, spinner |
| `accent-soft-bg` | `#CAFBF5` | expanded category header |
| `accent-outline` | `#94F7E3` | dashed empty-slot ring and "+" |
| `text-primary` | `#FFFFFF` | titles, labels |
| `text-secondary` | `#A8ADB0` | "Add an action" labels |
| `node-bg` | `#2A2A2A` | ring center node |
| `scroll-thumb` | `#7F7F7F` | panel scrollbar thumb |
| `disabled-gray` | ≈ `#444444` (estimated) | undo/redo disabled |
| hairline | ≈ `#333333` (estimated) | borders and dividers |
| `battery-green` | not sampled | battery icon and "READY" badge text |
| warning amber | not sampled | "NOT FOUND" badge, Easy-Switch and brightness warnings |
| warning red/pink | not sampled | Chrome "Extension Installation Required" banner |

### 2.2 Typography
- **Family (original).** The icon editor names "Brown Logitech" for text; the app UI uses a geometric sans that looks like the same face (**not confirmed** for the UI). A "Brown Logitech Pan Light" name appears in saved icon data.
- **Family (recreation, decided).** **Outfit** (SIL OFL), bundled as font files so Windows and Linux render the same. Fallbacks: Figtree, then Plus Jakarta Sans. Visual match to Brown is not verified; compare in Step 8.
- **Scale (≈ px, by eye)**

| Role | Size | Weight | Case |
|---|---|---|---|
| Screen title ("MX Master 3", "Actions Ring") | ≈ 32 | bold | mixed |
| Greeting ("Good Evening") | ≈ 28 | bold | mixed |
| Dialog title | ≈ 20 | bold | mixed |
| Panel title ("Actions", "Scroll wheel") | ≈ 22 | bold | mixed |
| Button, tab, category header, menu item | 14-15 | bold | UPPERCASE |
| Ring label | 15-16 | bold | mixed |
| Body / help text | ≈ 14 | regular | mixed |
| Captions on Settings pages | ≈ 14 | bold | UPPERCASE, gray |
| Small helper text | ≈ 12-13 | regular | mixed |

### 2.3 Spacing and sizes (measured in u)

| Item | Value |
|---|---|
| Left menu item | 110×40; pitch 56 |
| Right panel (editor) | width ≈ 396 (≈ 314 at minimum window); header strip height ≈ 98 |
| Panel header controls | ALL ACTIONS 156×47; bag button 47×47; search 48×47; gap ≈ 16 |
| Category row | 361×40; pitch 49 (gap ≈ 9) |
| List row | ≈ 36-40 high |
| Pill button (CUSTOMIZE RING) | 208×62, full radius |
| Plugin card | ≈ 173×107 |
| Profile card (Add Profile) | ≈ 197×233; pitch ≈ 222 |
| Slot disc | 44-46; ring radius ≈ 74 |
| Ring label chip | height ≈ 36; padding ≈ 10×8 |
| Profile dropdown | ≈ 280×80 |
| Slot popover | ≈ 343×147 |
| Slider | track ≈ 250-335 wide; readout right-aligned above |

A formal spacing scale was **not observed**; the values above are the measurements.

### 2.4 Corner radii, shadows, icons, themes

| Element | Radius / treatment |
|---|---|
| Rows, inputs, bordered buttons | ≈ 4 |
| Ring label chips | ≈ 3, 1 px darker border, soft drop shadow |
| Primary pill | fully rounded |
| Slots, center node, radio, badge circles | circles |
| Dialogs and popovers | black card, radius not measured; page behind is dimmed (dim level not measured) |
| Window | corners visibly rounded (radius not measured) |

- **Icons.** White line icons ≈ 20 u (≈ 1.5-2 px stroke) on black discs; app icons in full color; the "OS" plugin badge is a white rounded square with black "OS". Teal check circle (≈ 24) marks the active profile.
- **Themes.** Application Settings offers **Follow OS Theme** (selected), **Light Theme** and **Dark Theme**. Only the dark appearance was observed. The light theme was **not rendered** (switching it would change the user's setting). **Recreation: dark only** (decided); no light tokens are defined.

---

## 3. Screens and components

State legend: `—` = not observed.

### 3.1 Core components (observed states)

| Component | Default | Hover | Active / selected | Focus | Disabled | Other |
|---|---|---|---|---|---|---|
| Primary button (teal fill, black bold caps) | teal | no visible change | — | — | dimmed teal (CONFIRM with empty name, APPLY with no edit, arrow button before a template is chosen) | |
| Secondary button (black, 1 px border, white caps) | black | no visible change | — | — | — | text-only CANCEL variant (white or teal text) |
| Link (teal bold) | teal | no visible change | — | — | — | |
| Left menu item | white icon + label | icon and label turn teal | teal fill, black text | teal rounded-square ring | — | |
| Icon button (wrench, gear, pencil chip) | white | 1 px teal outline | opens menu or popover | teal ring (wrench shows teal fill) | undo/redo gray | |
| Toggle | dark track | — | teal track, white knob | — | — | |
| Radio | dark gray disc | label turns teal, disc lightens | teal disc with black dot | — | — | |
| Checkbox | dark square | — | teal with check | — | Global settings row (checked, dimmed) | ticked row gets a thin outline |
| Slider | gray track + teal fill, ring thumb, teal % readout | no visible change, no tooltip | drag or click | not reachable by arrow keys | — | discrete variant with dots (manual brightness) |
| Dropdown (preset) | black box + chevron | — | open list, current item teal | — | — | |
| Text input | black, 1 px border, placeholder | no visible change | teal border | teal border | — | ✕ circle clears the field |
| Search field | black, magnifier | — | teal/white border, ✕ clear | — | — | "RESULTS" heading; empty result shows only the heading |
| Category row | black, white caps, chevron-down | label turns teal | `#CAFBF5` header, black text, chevron-up | — | — | |
| List row (action) | black, 1 px border, icon + label | teal 1 px border and a teal dot (Volume Down) | — | — | — | dragging: dims with dark-teal text |
| Plugin card | black, centered icon + name | no visible change | teal 1 px border | — | — | ⋮ opens "Plugin settings" |
| Callout chip (device image) | black, white bold name + sub-line | — | teal fill, black text | — | — | long names truncate with "…" |
| Tooltip | white pill, black ≈ 13 px text, optional arrow | appears ≈ 1-2 s after hover | — | appears on keyboard focus ("Add Profile", "Redo") | — | |
| Badge | battery: black box, green icon, % text | — | — | — | — | CONFIGURING pill; NEW (mint pill, green text); READY (green outline); NOT FOUND (amber) |
| Dialog | black card, bold title, body, teal primary + outlined secondary, close × | — | — | — | — | page dimmed behind |
| Popover menu | black, icon + label rows | row highlight gray | — | — | — | |
| Scrollbar | thin | — | thumb `#7F7F7F` (panels) or teal (settings pages) | — | — | |
| Spinner | teal arc ≈ 40 u | — | — | — | — | shown while loading |
| Banner | tinted box with icon, text, black button | — | — | — | — | red (Chrome extension), amber (brightness warning) |

### 3.2 Home (device overview)
- **Layout.** Greeting at top left, top bar at right, one large device image per device with a small black badge underneath (battery % and a connection icon; the mouse showed the icon only). No card borders; the device name is not shown on Home.
- **Top bar.** ADD DEVICE, Smart Actions icon, Actions Ring icon, Account (avatar), gear.
- **Resize.** At minimum window size the devices scale down and stay centered.
- **States.** Default; **loading/configuring** (after a restart the mouse image was dimmed with a CONFIGURING pill for ≈ 10-20 s, then returned; the image was graphite after the restart and pale gray before); empty, error, unsupported: not observed.
- **Account modal.** Avatar, name, email, "Email notifications" toggle with marketing text and links, teal EDIT PROFILE, LOG OUT (not clicked), close ×.

### 3.3 Add device (pairing)
- **Select connection type.** Rows listed only what was available: on one visit only **Bluetooth** (single full-width tile, hint "To pair your device, plug in your Logi receiver or connect via Bluetooth."); on another, **Logi Bolt USB-A receiver** (subtitle "MX Mechanical"), **Logi Unifying receiver** (subtitle "MX Master 3") and **Bluetooth**. Tiles have a chevron; hover highlights.
- **Bluetooth tile.** Clicking it twice did nothing visible within 6-20 s.
- **Unifying row.** → "Searching devices…" (spinner, finger-on-switch illustration, headline "Restart your device", "Turn off your device and turn it back on to connect it.", STOP SEARCHING, close ×, back arrow). After a minute or two with no new device: **"No devices found"** (warning illustration, same text, SEARCH AGAIN). STOP SEARCHING only highlighted; the × closed the wizard.
- **Not observed:** confirm, verify, success steps (the mouse was already paired).

### 3.4 Device screen shell
Back arrow, device name (≈ 32), left vertical menu, battery badge bottom-left. The section opened by default is **Buttons / Keys** after a restart; during a session the last-opened section is reused.

### 3.5 Buttons and Keys (assignment)
- **Mouse (BUTTONS).** Device image with callouts: Middle button / Wheel button, Shift wheel mode / Top button, Forward / Forward button, Back / Back button, Gestures / Virtual desktops / Thumb button, Zoom in/out / Thumb wheel. Each callout has a small circle on the device. Per-app tab row at top right.
- **Keyboard (KEYS).** Programmable keys are outlined on the keyboard image: F1-F12, three Easy-Switch keys, four top-right function keys, and the Insert/Home/Page up/Delete/End/Page down cluster. Clicking a key shows a label (e.g. "Brightness down") and opens the Actions panel; the keyboard image shrinks and slides left.
- **Actions panel (right, titled "Actions").** Search box; **RECOMMENDED** radio list (the current action is a wide teal row); **SMART ACTIONS** (collapsible; empty state is one link "Create Smart Actions"); **OTHER ACTIONS** (collapsible flat alphabetical radio list, no icons; "Open web page" has a NEW tag). Esc closes the panel. The panel scrolls separately.
- **Recommended lists seen.**

| Control | Recommended |
|---|---|
| Middle button | Middle button, Shift wheel mode, Task view, Show/hide desktop, Gestures, Keyboard shortcut, Spotlight Effects, Show Actions Ring |
| Shift wheel mode | Shift wheel mode, Task view, Middle button, Gestures, Screen capture, Print screen, Keyboard shortcut, Spotlight Effects, Show Actions Ring |
| Forward | Forward, Paste, Volume up, Redo, Keyboard shortcut, Spotlight Effects, Show Actions Ring |
| Back | Back, Copy, Volume down, Undo, Keyboard shortcut, Spotlight Effects, Show Actions Ring |
| Thumb wheel (Zoom in/out) | Horizontal scroll, Zoom in/out, Volume up/down, Navigate between tabs, Keyboard shortcut; Other: Brightness up/down, Do nothing… (no Smart Actions or Actions Ring entry) |
| Keys | the key's own function (e.g. Brightness down, Emojis menu, Previous, Calculator, Home), Keyboard shortcut, Show Actions Ring |

- **Other Actions (read from the list).** Action center, Add desktop, Advanced click, Back, Brightness down/up, Calculator, Change pointer speed, Close desktop, Close window, Copy, Cut, Desktop left/right, Dictation, Do nothing, Emoji, Emojis menu, Forward, Input language, Lock, Maximize window, Minimize window, Mute/Unmute speaker, New browser tab, Next, Open application, Open file, Open folder, Open web page, Paste, Play/Pause, Previous, Print screen, Redo, Right Ctrl, Screen capture, Screen snip, Set screen brightness, Stop, Switch application, This PC, Undo, Volume down, Volume up, Windows Copilot, Zoom in, Zoom out (a few entries between "Next" and "Open application" were not read).
- **Gestures action.** Preset dropdown (Virtual desktops, Media controls, Windows management, App navigation, Zoom/Rotate, Pan, Arrange windows) above rows HOLD + MOVE LEFT / RIGHT / UP / DOWN and CLICK with their actions.
- **Keyboard shortcut action.** Text "Press key combination to assign shortcut (Eg. 'Ctrl + C' for Copy)" and a capture field; the callout reads "Keyboard shortcut / None" first. A lone key ("A") is accepted and applied immediately. The field's ✕ clears the field but **not the assignment** (callout and database kept "A"). A Ctrl+Shift chord could not be entered by the test tools.
- **Show Actions Ring action.** NEW tag; expands to "Actions Ring is a customizable digital extension of your device that gives you access to tools, profiles and more in one press." and a teal link **CONFIGURE ACTIONS RING**, which opens the ring editor.
- **Assign / change / clear.** The callout, the list highlight and the database update; clearing uses **Do nothing**; there is **no reset-to-default control**, only re-selecting the original action.
- **Conflicts.** Assigning an action already used elsewhere (Gestures on two buttons) gave **no warning**. Search: live filter under "RESULTS"; no matches shows only the heading (no message).
- **Per-app tabs.** Global (grid icon), Chrome, Edge, Zoom, **+**; teal underline on the active tab. **+** (or ADD APPLICATION) opens "Select Applications": pinned checked "Global settings", collapsible ALL APPLICATIONS checklist (icon, name, checkbox), **no search**. Ticking an app adds a preview tab and shows CONFIRM / DISCARD. CONFIRM → "Device configured" dialog (app icon with green check, "Success! You can now customize the buttons for the added applications.", CONTINUE). Hovering a tab shows a gray background, a name tooltip and a small teal circular × that opens "Remove custom settings? This will permanently remove custom settings for the buttons for the app <name>." (REMOVE / CANCEL). A removed app stays in the registry list.

### 3.6 Point and Scroll (mouse)
Three callouts show live values: **Scroll wheel** (direction, smooth scrolling, SmartShift), **Thumb wheel** (speed, direction), **Pointer speed** (%). Each opens a right-hand panel; the callout and the panel update together.

| Panel | Controls | Notes |
|---|---|---|
| Scroll wheel | Scroll direction radios (Inverted / Standard); Smooth scrolling toggle; SmartShift toggle + SENSITIVITY VALUE slider (%) | SmartShift off hides the slider and shows **SCROLL MODE** radios (Free spin / Ratchet); the callout does not show scroll mode |
| Thumb wheel | Speed slider (%), direction radios (Default / Inverted) | |
| Pointer speed | one slider (%) | no DPI value anywhere |

- **Sliders.** 0-100%, 1% steps, teal % readout; click and drag work; dragging past the end clamps (0% left, 100% right); the far-left edge pixel did not register. No numeric input, reset button or thumb tooltip. **Arrow keys do not move sliders.** 50% is the default for speeds, 83% for sensitivity.
- **Consistency.** Callout text and panel value always matched; values persisted across a UI restart (Smooth scrolling).

### 3.7 Backlighting, Easy-Switch, device Settings (keyboard)
- **Backlighting.** Two callouts ("Backlighting / Time Duration: 30 sec / Brightness: Auto" and "Backlighting Effects / Pattern: Static"). Panel "Modify Settings": Backlighting toggle; Backlighting Duration slider (30 sec); **Automatic Brightness** toggle (off reveals **MANUAL BRIGHTNESS** slider, several discrete stops (about 6), "Level n", and an amber box "Disabling automatic brightness may impact the visibility of keys in certain environments"); Battery saving mode toggle ("turns off backlighting when battery level drops below 10%"); RESET BACKLIGHTING (becomes active only when something differs from default). Effects: radios Static, Contrast, Breathing, Waves, Reaction, Random.
- **Easy-Switch.** Callout shows three numbered slots; **CONFIGURE** opens a panel: three numbered tiles (current in teal) with name and "Windows 11.0 | Bluetooth" (others "Bluetooth"), then "Link compatible devices" with Learn more, a COMPATIBLE DEVICES label and an amber box "No compatible devices found!". Rename and the pick-up-to-3 list were not seen.
- **Device Settings (both devices).** One scrolling page: ABOUT (firmware version, status line, CHECK FOR UPDATE, serial number with copy icon on the keyboard), Support link, Feature tour (LAUNCH FEATURE TOUR), GENERAL, OTHER. Mouse GENERAL: Swap left/right buttons. Keyboard GENERAL: "Always keep the keyboard in Windows layout", "Use F1, F2, etc. keys as standard function keys" (Fn+Esc hint), **Disabled keys** checkboxes (Num lock, Caps lock, Scroll lock, Insert, Windows/Start key). OTHER: "Automatically backup all devices" toggle + last-backup line, **Restore backup** (opens a modal "Choose the backup to restore": THIS COMPUTER radio cards with name, computer model, date and age; teal RESTORE BACKUP; close ×), **Restore to Default** (RESET TO DEFAULT SETTINGS), **Remove device** (REMOVE DEVICE). The last two dialogs were not opened.
- **Firmware check.** CHECK FOR UPDATE → spinner "Checking for updates…" → "You have the latest version!" in about 5-10 s.

### 3.8 Actions Ring (LAYOUT, SETTINGS, editor) — see section 4 for the ring itself
- **LAYOUT.** Left menu (LAYOUT, SETTINGS), a strongly blurred image of the saved ring (about seven colored icons around a gray center dot), and a centered teal pill **CUSTOMIZE RING →**.
- **SETTINGS.** Scrolling page: GENERAL (Support link, Feature tour link), APPEARANCE (Size: Small, Medium (Default), Large radios), SHORTCUT (heading "Keyboard shortcut", help text "Open Actions Ring at your cursor with a keyboard shortcut. Shortcuts should consist of at least 1 modifier key and 1 other key. For example: Ctrl+T, Ctrl+Alt+A", input "Press key combination" with ✕). Title and left menu stay fixed; a teal scrollbar runs at the far right.
- **Editor.** Loads in ≈ 3-12 s (blank, then spinners in both halves). First open shows a "Here's what's new" modal (SHOW ME HOW!, close ×), closing asks "Are you sure?" (SKIP THE TOUR / CANCEL). Regions: back arrow; profile tab row; ring canvas; undo/redo bottom-left; wrench and gear bottom-right; right panel. The right panel stayed on a spinner after returning from the Add Profile flows.
- **Right panel.**
  - Header: ALL ACTIONS button (wraps to two lines at small width), teal bag button, search button.
  - ALL ACTIONS → **INSTALLED PLUGINS** grid (System, Actions Ring), the button becomes **× CLOSE**, a teal **FIND MORE FROM MARKETPLACE** button is pinned at the bottom. The System card has a ⋮ with **Plugin settings**.
  - Plugin actions view: badge + name ("System Actions", ⋮ → Plugin settings) and category rows. System: MEDIA & VOLUME (System Volume, Toggle Mute, Volume Up, Volume Down, Play/Pause, Next Track, Previous Track, Stop, Play Sound), OPEN, NAVIGATION, UTILITIES, SYSTEM, MOUSE, KEYBOARD, DATE AND TIME, WIDGETS, ADVANCED. Actions Ring: DEVICE NAVIGATION (Switch Profile), FOLDERS (Folder), loose "Adapt to App On/Off".
  - Search: input "Search actions" with ✕; empty text "search any action…"; results grouped under a plugin header and a raw key heading (e.g. `mediaAndVolume`), matches highlighted on a light-teal background.
- **Wrench menu (opens on hover).** How To ▸ (Device features intro, Customization tips, How To video library), Support, What's New. **Gear popover (click).** "Adapt to App" toggle (on) with "Automatically adapt device settings based on the active application".
- **Slot popover and icon editor.** See section 4.5.

### 3.9 Profiles (Actions Ring) and per-profile menus
- **Tab row.** Global grid icon, one icon per app profile, **+**; chevron under each icon opens a **profile dropdown** (black, ≈ 280×80): one row per profile (name, teal when active; teal check circle on the active one; ⋮) and **+ ADD PROFILE**. Names seen: "Default General Profile", "Brave Profile". The ring changes when a tab is clicked (settles in ≈ 0.5 s).
- **⋮ menu** (right of the dropdown): Rename, Duplicate, Export, Remove.
  - **Rename** → dialog "Rename your Profile" ("Give your profile a name."); input pre-filled, not focused on open; empty name dims CONFIRM; a duplicate name is accepted with no warning; Enter submits.
  - **Export** → native Save dialog "Export selected profile", default name `<profile>_ring`, type "Profiles", writes a `.lp5` file (a zip, ≈ 4 KB for two actions); no in-app confirmation.
  - **Remove** → "Are you sure you want to remove <name>?" (NO / YES, REMOVE). Removing the **last** profile of a plugin instead shows "Remove Chrome profiles & plugin" (warning text, affected devices Dialpad and Keypad, affected application Loupedeck, UNINSTALL / CANCEL).
  - **Duplicate** was not activated.
- **+ tab → "Add New Profile for Actions Ring"** (back arrow, EXIT). Three black cards, each with a teal arrow button: GENERAL PROFILE, APPLICATION PROFILE (Photoshop/Illustrator/PowerPoint icons), IMPORT PROFILE; CANCEL link below. A hovered or last-focused card gets a teal outline.
  - **Application Profile** → "Select application": search field, SUPPORTED APPLICATIONS (Chrome, VSCode, Zoom after ≈ 5 s), OTHER APPLICATIONS (4-per-row tiles; search shows "No supported applications found" when none match; a teal "+" at the bottom). Choosing an app → "Choose a profile for <app>": a "Default" template card (if any) or "No profiles for this app yet", a "No preview available" gray placeholder ring, START WITH A BLANK PROFILE, DISCOVER MORE ON MARKETPLACE, dimmed arrow. Chrome: a "Done!" dialog (tip about finishing plugin setup, CONTINUE) then an "Extension Installation Required" dialog (OPEN CHROME WEB STORE / CANCEL) and a red banner with INSTALL FROM CHROME WEB STORE and an amber badge on ALL ACTIONS. Creating a profile for an app that already has one succeeded and named it "<name> (1)".
  - **Import Profile** (package structure: see 3.9.1) → native "Select profile file to be imported" picker (filter "Profiles"; no drag-and-drop area). Empty, garbage and truncated `.lp5` files and a cancelled picker all returned silently with **no error message**. A valid export with a wrong extension was **accepted**. A valid file opens **"Select application"** ("Choose an application to link with this profile.", app dropdown, BROWSE…, CANCEL, CONFIRM); CONFIRM created "<name> (1)" with the exported ring; CANCEL created nothing.

### 3.9.1 Profile package (`.lp5`) structure
**Observed** by opening one real export (`Brave Profile`, two actions, about 4 KB) as a ZIP:

| Entry | Size (bytes) | Content |
|---|---|---|
| `ApplicationInfo.json` | 602 | `$type`, `name` ("brave"), `displayName`, `description`, `deviceType` ("Loupedeck72"), `nativePluginName`, `hasNativePlugin`, `processOrBundleName`, `modes[]` (one: `main` / "Main"), `defaultProfileName` (hex id), `isEnabled` |
| `ProfileInfo.json` | 9557 | top-level keys: `$type`, `name`, `profileFlags`, `displayName`, `description`, `deviceType`, `applicationName`, `nativePluginName`, `hasNativePlugin`, `additionalNativePluginNames`, `lastModifiedTimeUtc`, `profileSettings`, `actionImages90`, `actionImages60`, `wheelImages`, `actionColors`, `layout`, `macroCommands`, `macroAdjustments`, `profileCommands`, `profileAdjustments`, `conversionHistory`, `packageName`, `packageVersion`, `profileActions` |
| `metadata/LoupedeckPackage.yaml` | 108 | `type: Profile5`, `name` (32-char hex id), `displayName`, `version` (`1.0.9849.2749`) |
| `metadata/AdvancedInfo.json` | 37 | `{"additionalPluginNames": []}` |
| `metadata/ProfilePreview.json` | 3502 | preview data for the profile (contents not inspected) |

- **Device type** is stored in both JSON files (`deviceType`: `Loupedeck72`), so an import check against it is possible. Whether the original enforces it was **not tested**.
- **Not inspected:** the inner shape of `layout`, `profileActions`, `actionImages90/60` and `profileSettings`.
- **Not observed:** plugin packages (`.lplug4` / `.lplug5`) and `.lp4` files. The user's notes say public sources describe `.lp4` / `.lp5` as profile ZIP packages and a community write-up documents `ProfileInfo.json`; I did not open those sources. The structure above matches the "ZIP with `ProfileInfo.json`" description.
- **Keep a copy** of a real export in the repository as a test fixture; the one used here sits in the session scratchpad and may be cleared.

### 3.10 Smart Actions
- **List screen.** Search, IMPORT, teal CREATE; left tabs TEMPLATES (default) and MANAGE; dismissable teal banner per tab; category pills; "Most Recent" sort dropdown; template cards (app icons, name, description, category tag, **ADD**); FEATURE TOUR and FEEDBACK at the bottom; MANAGE was empty (illustration).
- **Create editor.** "If…" bar **Add trigger** (Application, Device, Actions Ring, System, Shortcut) and "Then…" bar **Add action** (Application, Keystroke, Text, System, Delay); **+ Add label** chip; TRY IT and SAVE; Need help?; FEEDBACK. The **Shortcut** trigger opens a dialog ("up to 3 modifier keys (Ctrl, Alt, Shift) and one other key. This shortcut will override OS shortcut.", capture field, CONFIRM dimmed until a key, CANCEL). Leaving with nothing added showed no prompt. The other trigger and action forms, TRY IT and SAVE: not observed.

### 3.11 Logi Flow (MX Master 3 FLOW section)
1. **Welcome:** two-laptop illustration, "Welcome to Logi Flow", description, teal SETUP FLOW.
2. **Step 1 "Connect other computer(s)":** diagram "This computer" (green READY badge) and a gray "Other computer(s)" box; callout "1. Install Options+ / 2. Pair mouse on different channel / 3. Connect to same network"; text "Follow the above 3 steps on other computers to connect to them via Flow."; Need help? link; CONTINUE, CANCEL. **No progress indicator, no Back button.**
3. **Step 2 "Searching for computers":** spinner in the second box, "This process may take up to a minute", CANCEL.
4. **Failure (after ≈ 1 min):** amber box with "!" and NOT FOUND badge; "No computers found. Bummer!"; "We searched everywhere… No computers found on your network. Let's try again—follow the above steps on other computers."; Need help?; TRY AGAIN, CANCEL. Cancel returns to the welcome screen.

#### 3.11.1 Recreation extensions: real Flow engine (NOT observed in the original)
Decision: Flow is backed by a real engine, reimplemented from the public TwinDesk protocol description (docs/protocol.md of github.com/inukaasith/twindesk, GPL-3.0). **No TwinDesk source is copied**; only the documented wire behavior is followed, so this project's license stays independent. Verify the protocol doc's terms and the pairing/consent details before building step 3 below.
- **Engine interface.** `FlowEngine`: `discover()`, `pair(code)`, `peers`, `layout`, `events`. Implementations: `MockFlowEngine` (reproduces the four observed screens, including the ≈ 1 min "not found") and `TwinDeskProtocolEngine`. Screens use only the interface.
- **Discovery and pairing.** UDP discovery on 47801, one TLS WebSocket per link on TCP 47800 pinned to the paired device's certificate, JSON `hello`/`welcome` handshake, unknown fields ignored, keepalive (≈ 1 s busy, ≈ 5 min idle). Step 1 text changes from "Install Options+ / Pair mouse on different channel" to a pair-code or QR step; the Searching screen lists live peers. Pairing needs consent on both computers.
- **Input crossing.** Mouse and keyboard cross screen edges. First over the TLS session, then an encrypted UDP lane (HKDF-SHA256, AES-256-GCM, replay window). Platforms: Windows first, Linux X11, Wayland best effort (same limits as 6B).
- **Clipboard.** Text first, then images with a size cap; on/off toggle in Flow settings.
- **Files.** Drag-and-drop over a per-transfer HTTPS server with a token and hash check; progress and cancel UI.
- **New screens/states** (all unobserved, built from tokens in section 2): pair code/QR, connected computers list, computer layout (edge arrangement), consent prompt, errors (certificate mismatch, computer offline).
- **Security rules.** Certificate pinning, no plaintext fallback, no telemetry, no clipboard or file contents in logs.

### 3.12 Application Settings (gear)
Left menu in this order: GENERAL, FEEDBACK & SUPPORT, LOGI SERVICES, BETA FEATURES, NOTIFICATIONS, PRIVACY & DATA.

| Page | Contents seen |
|---|---|
| GENERAL (does not scroll) | version line, "You have the latest version!" + release notes link, CHECK FOR UPDATE, "Automatically install software updates" toggle, Language dropdown ("Use system language"), Color theme cards (Follow OS Theme selected, Light Theme, Dark Theme) |
| FEEDBACK & SUPPORT | Share general feedback, Rate now, Share beta feedback, Report issues / request support, Bluetooth connectivity issues report |
| LOGI SERVICES | Logi Plugin Service version, "Run Logi Plugin Service in the background" toggle, RESTART LOGI PLUGIN SERVICE, On-Screen Overlay toggle |
| BETA FEATURES | "New Action Picker" (Beta tag, off) only |
| NOTIFICATIONS | General: Star ratings, Warn if Logi Plugin Service is needed; Overlays: Low battery, Caps/Num/Scroll/Fn lock, Mic mute/unmute (all on) |
| PRIVACY & DATA | Share usage data for Analytics (off), Recommendations (off), End User License Agreement link |

### 3.13 Plugin settings
Opened from the System card ⋮ (or the System Actions ⋮). A modal "Plugin Settings" with one gray card: "OS" badge, **System**, "Version 6.0", "by Logitech Europe SA", **Show more ▾** (expands to a HOMEPAGE button; toggles to Show less), teal CLOSE. It has **no toggles, fields or settings**; the Actions Ring plugin card has no ⋮.

### 3.14 Startup, close and persistence
- The window's × quits the whole UI at once (all `logioptionsplus.exe` processes exit) with no prompt; the agent, appbroker, updater and plugin-service processes keep running.
- Relaunch from the Start-menu entry: same window size; Home with a CONFIGURING mouse tile for ≈ 10-20 s; the device screen opens on Buttons; a changed setting (Smooth scrolling) was still on. No "unsaved changes" or "restart required" prompt appeared.
- Every device setting change was written within ≈ 1 s (verified in the database) and triggered an automatic cloud backup ("Last backup … seconds ago").

---

## 4. Action Ring spec

### 4.1 Geometry (editor canvas, in u)
- Canvas ≈ 798 wide at default size; ring centered; center (472, 472) in the 1344×896 frame at default size.
- **8 slots**, 45° apart, starting at the top and going clockwise, radius ≈ 74; disc diameter 44-46.
- Center node: circle 26, `#2A2A2A`, white "×" (≈ 8). Click and drop on it did nothing.
- The ring keeps its size when the window shrinks.

### 4.2 Slots and labels
| Slot type | Look |
|---|---|
| Filled | black disc, white line icon ≈ 20; label chip: black, white bold text with the action name |
| Empty | transparent disc, dashed `#94F7E3` outline (≈ 1.5), "+" glyph; label chip with gray `#A8ADB0` text "Add an action" |
| Folder (e.g. "Explore AI") | filled disc with a small stacked-edge sliver behind it; hover tooltip "Click to open folder" |

Labels sit above and below the top and bottom slots (centered) and outside the other slots (gap ≈ 14-18).

### 4.3 States
| State | Filled slot | Empty slot |
|---|---|---|
| Rest | as above | as above |
| Hover | no visible change (tooltip on folders) | disc fills with pale mint |
| Selected (click) | teal ring, teal label with black text, popover | teal glow, label turns teal with black text; no popover |
| Right-click | no menu | no menu |
| Drag in progress (anywhere) | dashed teal ring | dark-teal filled disc with light "+"; every label gets a dashed teal rectangle |
| Drop target hovered | ghost chip covers it; no separate highlight seen | same |
| Disabled / unsupported | not observed | not observed |

### 4.4 Drag and drop
- **Pick up** an action row (list or search results): row dims (text dark teal) and a **ghost chip** appears at the pointer (black, 1 px teal outline, icon + name, offset to the right).
- **Drop on an empty slot:** fills it (≈ 1-2 s), enables undo.
- **Drop on blank canvas, the right panel or the center node:** cancelled, no change.
- **Reorder:** dragging a filled slot onto an empty slot moves it; the source becomes empty. Dragging a slot onto blank canvas snaps back.
- **Remove:** no working gesture was found in the original (drag out, drag to center or panel, Delete, Backspace, center click). Recreation: **implemented** (a deliberate addition): Delete or Backspace on the selected slot, or ⋮ → "Remove action" in the slot popover; one undo step; the slot's custom icon text is cleared (undo restores the action but not the custom text).
- **Esc during a drag:** not testable (the test tool blocks keys while the button is held).

### 4.5 Slot popover and icon editor
- **Popover** (click a filled slot), ≈ 343×147: "OS" source badge, action name, close ×, thumbnail with a pencil chip, description text, resize grip bottom-right.
- **Edit icon dialog** (pencil): title "Edit icon: System - <name>", close ×; three panels. Icon Library (collapse chevron, search, "Default Icons" group ⋮, GET MORE ICONS). Preview stage (undo/redo, revert and upload tools, hint "Select, or drop a new icon here. Max file size: 150kb. Click to edit size and position elements."). Edit panel (Background swatch, Layout 4 buttons, Icon eye + Icon Color, Text eye + Text field + Font type "Brown Logitech…" + Font size stepper "27px" + Color). Footer CANCEL, APPLY TO MULTIPLE, APPLY (dim until the field loses focus after an edit). The preview updates live; APPLY did not add its own undo step in the test.

### 4.6 Undo and redo
Icons at bottom-left, dimmed until an edit. Undo walked back in reverse order, went dim at the original state, and redo stayed available; a new edit after an undo disabled redo. A reorder and an icon-text edit undid and redid together as one step. File and UI state matched at every check.

### 4.7 Open and close behavior
- **In the app (observed):** the ring editor opens from CUSTOMIZE RING (≈ 3-12 s load, see section 6); back arrow closes it with no prompt.
- **The on-screen pop-up ring itself** (shown at the cursor when triggered): **not observed**, because it needs the physical trigger or a global shortcut that the test tools cannot send (section 7). Section 4.9 holds the working spec taken from public sources.

### 4.8 Trigger options in the UI
- Keyboard shortcut field on the ring's SETTINGS tab (modifier + key required per the help text).
- Assigning **Show Actions Ring** to a mouse button or keyboard key in the Actions panel.
- No gesture-based trigger, no preview or demo, and no unsupported-device state were present or observed.

### 4.9 Pop-up ring (at the cursor): working spec from public sources, NOT observed
Source: the user's notes citing Logitech support ("Actions Ring" article on support.logi.com), the Logitech Actions Ring product page, and one third-party review (dataholic.de). I did not open these sources; treat each row as a claim, not a finding.

| Aspect | Working spec | Status |
|---|---|---|
| Trigger | "Show Actions Ring" assigned to any customizable mouse or keyboard button, or a keyboard shortcut set in Actions Ring settings, usable from any app | documented (matches the UI in 4.8) |
| Position | opens at the cursor | documented |
| Selection | move the cursor over a round bubble and click; or navigate by keyboard and press Enter or Space on the highlighted bubble | documented |
| Alternate flow | hold the trigger, flick toward a slice, release to run it | **unconfirmed**; build as a setting, off by default |
| Content | tools, Smart Actions, plugins; adapts to the foreground app | documented |
| Slot count | not confirmed (a review mentions four favorites; the editor observed here has 8 slots) | keep configurable, default 8 |
| Ring diameter, bubble size, open/close timing, edge-of-screen behavior, hover and focus styling | unknown | **must be recorded on the device before building** |

**Provisional values and capture protocol.** The machine-readable spec is [popup-ring.spec.json](popup-ring.spec.json); it holds one entry per item below with a `status` ("assumed" until measured) and a `measured` field to fill in. Capture both the mouse trigger and the keyboard trigger, since they may differ.

| Item | How to record | Provisional default (**assumed**) |
|---|---|---|
| Ring diameter | screenshot at 100% display scaling; measure outer edge to outer edge | 240 px |
| Bubble size and gap | measure one bubble and the gap between bubbles | 56 px bubbles, 8 px gap |
| Slot count | trigger in 3 apps (general profile, a browser, an IDE); count each time | 8, configurable |
| Open and close timing | record at 60 fps or higher; step frame by frame; note first and last motion frame | 120 ms open, 90 ms close, ease-out |
| Edge-of-screen behavior | trigger with the cursor at each corner and edge; note shift, clip or flip | clamp fully inside the screen |
| Hover styling | capture one hovered and one idle bubble; record scale, fill, glow, label | 1.08x scale, brighter fill, label shown |
| Focus styling | open with the keyboard trigger; arrow through bubbles; capture the indicator | 2 px high-contrast outline |
| Dismiss | test Esc, outside click, re-pressing the trigger | all three dismiss |

The review's own screen capture reached only about 27-47 fps (section 6), too slow for a 90-120 ms animation, so the timing row needs a 60 fps or faster recorder.

Prototype behavior (decided, not original): a frameless, always-on-top, transparent window centered on the cursor, clamped to the screen edges, dismissed by Esc or an outside click.

**Slot removal (decided, not original; implemented).** The slot popover has a ⋮ button with "Remove action", and Delete or Backspace removes the selected slot (see 4.4 and 7.2).

---

## 5. Interaction and accessibility

### 5.1 Focus rings and tab order (ring editor, keyboard only)
Focus indicator: **teal 1 px rounded-square outline** on icon controls (the wrench appears filled).

| Tab stop | Element | Visible focus | Tooltip |
|---|---|---|---|
| 1 | Back arrow | yes | — |
| 2 | Global profile tab | yes | — |
| 3 | Brave profile tab | yes | — |
| 4 | "+" tab | yes | "Add Profile" |
| 5-10 | six stops (unidentified; panel header buttons and ring slots expected) | **no ring seen** | — |
| 11 | Redo | yes | "Redo" |
| 12 | Wrench | yes (filled) | — |
| 13 | Gear | yes | — |
| 14-15 | Window minimize, close | yes | — |
| then | File Explorer behind the app | — | — |

Undo is skipped while disabled. Focus did not get trapped. Other screens' tab order: **not observed**.

### 5.2 Keyboard behavior
| Key | Behavior seen |
|---|---|
| Esc | closes the Actions panel, the profile dropdown and ⋮ menu |
| Enter | submits the Rename dialog; activates a focused menu item (Export, Remove) |
| Space | no visible effect on a focused ⋮ (one run) |
| Arrow keys | in the open profile dropdown: Down moves between rows and ⋮, Right opens the ⋮ menu, Down walks its items; **sliders ignore arrows** |
| Tab | moves focus; leaving the dropdown closes it |
| Delete, Backspace | no effect on a selected ring slot |

The ⋮ menu worked **only by keyboard** in the sequence "Esc, click the tab chevron, wait ≈ 3 s, Down, Down, Right"; it was flaky with other sequences.

### 5.3 Pointer behavior
The profile dropdown closes when the pointer leaves a narrow area (open with the pointer at x=800 over its name row; closed at x≥820 although it is drawn out to x≈1017), so its ⋮ buttons could not be reached with the mouse in these tests. Single-line cause not established.

### 5.4 Tooltips (observed)
Tab name (e.g. "Calculator"), "Add Profile", "Redo", "Click to open folder"; callout chips, no slider tooltips; wrench menu opens on hover; the ⋮ on a plugin card opens "Plugin settings".

### 5.5 Dialogs and messages (observed text)
| Context | Message |
|---|---|
| Add device, nothing found | "No devices found" / "Restart your device" |
| Flow, nothing found | "No computers found. Bummer!" |
| Remove profile | "Are you sure you want to remove <name>?" |
| Remove per-app settings | "Remove custom settings? This will permanently remove custom settings for the buttons for the app <name>." |
| Remove last profile of a plugin | "Remove Chrome profiles & plugin … will no longer function" |
| Chrome profile | "Extension Installation Required…" (dialog and banner) |
| Brightness off | "Disabling automatic brightness may impact the visibility of keys in certain environments" |
| Easy-Switch | "No compatible devices found!" |
| Search empty | **no message** |
| Import failures | **no message** (empty, garbage, truncated files) |
| Duplicate names or duplicate button assignments | **no warning** |
| First ring editor open | "Here's what's new" then "Are you sure?" |

---

## 6. Motion

Measured with a background screen-capture script (timestamps from `perf_counter`; capture rate limits the resolution). No easing curves are recoverable from single-frame steps.

| Interaction | Trigger | Capture | Duration | Easing |
|---|---|---|---|---|
| Home → device page | click device | 7.2 fps (≈ 140 ms/frame) | ≈ 510 ms of change (±140), 4 changed frames | not determined |
| Slot hover fill on / off | pointer enter / leave | 27.7 fps (≈ 36 ms) | one frame each way (< ≈ 36-72 ms) | none seen (no tween) |
| Slot popover open | click filled slot | 27.7 fps | one frame | none seen |
| Profile dropdown open / close | click chevron / Esc | 47 fps (≈ 21 ms) | one frame each way | none seen |
| Profile switch (ring change) | click tab | 26.3 fps | settled within ≈ 0.5 s of the first visible change | not determined |
| Ring editor load | CUSTOMIZE RING | screenshots | ≈ 3-12 s with spinners | n/a |
| Device tile "CONFIGURING" after restart | app launch | screenshots | ≈ 10-20 s | n/a |
| Drag feedback (ghost, target highlights) | pointer down + move | screenshots | immediate | not measured |
| Page transitions in general | click | screenshots | 2-5 s in this session, often with a blank frame | n/a |

Spinner: teal arc ≈ 40 u; rotation speed **not measured**. Hover color changes: durations **not measured**. Toggle and slider transitions: **not measured**.

---

## 7. Gaps and unknowns

### 7.1 Gaps (not observed, with reason)

| Gap | Why it is a gap |
|---|---|
| The on-screen Actions Ring pop-up (open/close animation, at-cursor layout, slot hover while open, size S/M/L effect) | needs the physical trigger or global shortcut; the test tools cannot press the device or send the chord (Ctrl+Shift chord blocked) |
| Remapped buttons and keys working in real apps | cannot press physical devices |
| Automatic profile switching when the foreground app changes | needs a real button press to see the effect; the UI offers no way to simulate it |
| Flow beyond the "No computers found" screen (success, computer layout, settings) | needs a second computer |
| A valid-file Import beyond the dialog described, Export confirmation text | export succeeded silently; import happy path was done once (creates "<name> (1)") |
| General Profile creation flow | not opened past the cards |
| Duplicate profile, Export and Duplicate menu items beyond Export | Duplicate not activated |
| How to remove a ring slot | no working gesture found |
| Light theme | not rendered (would change the user's setting) |
| Restart persistence of ring edits and of per-profile data; startup at sign-in; tray icon and tray menu | tray and taskbar not reachable; ring edits were reverted before the restart |
| Fn-row toggle persistence | the setting is stored on the keyboard; no data file changes |
| Easy-Switch rename, up-to-3 link list; Flow computers layout | no data / one-computer setup |
| Firmware update (DFU) flow | no update available |
| Bluetooth pairing past the first screen | the mouse was already paired; Bluetooth tile did nothing |
| Logi Voice, Profiles area, Notifications home entry, AI Portal | not present on this install |
| Webcam, Litra, presenter and Craft screens | no such devices |
| Reset to default and Remove device dialogs | destructive; not opened |
| Smart Actions Device/Application/Actions Ring/System forms, TRY IT, SAVE | only the Shortcut dialog was opened |
| Focus rings on every other screen and the six unidentified tab stops | only the ring editor was walked |
| Hover/pressed states of most buttons and links | no visible change in still captures; pressed state not captured |
| Animation easing, spinner speed, toggle/slider transitions, modal dimming level | not measurable with single-frame steps |
| Font family of the UI itself, hairline and disabled colors, warning colors, spacing scale | not sampled or not confirmed |
| Cause of the profile dropdown ⋮ unreachable by mouse, Esc-during-drag, scroll lag, 2-5 s page transitions | no dev tools; some lag may come from the test environment |
| Pop-up ring diameter, bubble size, open/close timing, edge-of-screen behavior, hover and focus styling | not observable with the test tools; **record on the device before building** (4.9) |
| Inner schema of `ProfileInfo.json` (`layout`, `profileActions`, `actionImages90`, …) | only the top-level keys and the other package files were read (3.9.1); extract the rest from a real export before writing the `.lp5` code |

### 7.2 Deliberate deviations from original

The recreation fixes these observed defects. Message texts are new (the original has none). The first four were requested; the rest apply the same decision and were not individually confirmed.

| # | Area | Original behavior (observed) | Fixed behavior in the recreation |
|---|---|---|---|
| 1 | Import of an invalid file | empty, garbage and truncated `.lp5` files and a cancelled picker return silently; nothing is created and no message appears | show an error message that names the problem (not a valid package, missing `ProfileInfo.json`, wrong device type); create nothing; a cancelled picker stays silent |
| 2 | Conflicting assignments | assigning an action already used on another control (Gestures on two buttons) gives no warning | show a warning naming the other control; allow the user to keep or undo the change |
| 3 | Sliders and arrow keys | sliders move only by mouse; arrow keys do nothing | Left/Down decrease and Right/Up increase by 1%; Home and End jump to 0 and 100 |
| 4 | Keyboard shortcut ✕ | ✕ clears the field but not the assignment (callout and database kept "A") | ✕ clears the field and the assignment together; the callout shows "None" |
| 5 | Focus visibility | six Tab stops in the ring editor show no focus ring | every stop shows the 1 px accent focus ring and has an accessible name |
| 6 | Profile ⋮ menus | ⋮ buttons in the profile dropdown could not be reached by mouse (dropdown closed when the pointer left a narrow area) | dropdown stays open while the pointer is inside it; ⋮ reachable by mouse and keyboard |
| 7 | Empty search results | only the "RESULTS" heading is shown | heading plus a "No results" line |
| 8 | Duplicate profile names | rename to an existing name is accepted silently | warn and ask for a different name (or auto-suffix as the original does for Import) |
| 9 | Wrong-extension import | a valid package renamed `.txt` was accepted | accepted only after content validation; keep `.lp5` as the picker filter (see 3.9.1) |
| 10 | Right panel after Add Profile flows | stayed on a spinner | always resolves to the action list |
| 11 | Slot removal | no working gesture in the original | Delete or Backspace on the selected slot, or ⋮ → Remove action in the popover; undoable (implemented) |
| 12 | Load timing | 3-12 s editor load, 2-5 s page transitions | fast mocks by default; `--simulate-latency` reproduces the original timings for comparison (Step 1) |

---

## 8. Changelog

**This update (merge of 16 review passes into one structure)**
- Rebuilt the file around the eight sections above and added the **Recreation Action Plan**. Removed all content that was only taken from the app's string file (for example webcam, Litra, presenter and Craft screens, Logi Voice, firmware wizard steps, pairing steps past the first screen, macOS permission pages, migration screens); those are now listed in section 7.
- **Resolved conflicts**
  - Profiles: per-app rings are separate **profiles** (not slot-by-slot overrides).
  - Scroll mode: the Free spin / Ratchet control exists once SmartShift is off.
  - Keyboard: manual brightness (6 stops) exists; the Fn toggle is device-side.
  - Application Settings menu order is the live order; GENERAL does not scroll and has no logging or About block.
  - Ring tab row: clicking an inactive tab was seen both to open its profile dropdown first and, in a later run, to switch the ring and open the dropdown at once; the behavior was not consistent across runs.
  - Plugin settings has no controls.
  - Window is resizable; closing quits the UI.
- **Added since the last version:** design tokens, component state tables, undo/redo behavior verified against disk, timing measurements by frame capture, ⋮ menu items and dialogs, per-app profile add/remove, Import/Export behavior, Flow failure screen, persistence test, UI-only remap behavior including the shortcut-clear inconsistency.
- **Observed defects** (shortcut ✕, slider arrow keys, six Tab stops without focus ring, ⋮ unreachable by mouse, silent Import failure, no conflict or duplicate warnings, no empty-search message, spinner after Add Profile) are now tracked as fixes in the table in 7.2, not repeated here.

**Update 2 (decisions folded in)**
- Added the observed `.lp5` package structure (3.9.1), the pop-up ring working spec from public sources (4.9, marked not observed), the "Deliberate deviations from original" table (7.2), and two new gaps (pop-up ring visuals, inner `ProfileInfo.json` schema).
- Recorded decisions: font Outfit (bundled), dark theme only, Windows and Linux, two mocked devices with a generalizable model, fast mocks with a latency flag, `.lp5` only, reusable `assets/` folder with placeholder fallback, slot removal out of scope with a reserved placeholder.
- Plan changes: pop-up ring window added to Step 6 as a risk; new Step 9 for `.lp5` import/export with a round-trip test.

**Update 20 (mouse Gestures explored in Logi Options+ 3.10.1050079; device names load from a cache in the clone)**
- **Where:** MX Master 3 → BUTTONS → click a button's circle → Actions panel. "Gestures" is listed first under RECOMMENDED for the Thumb button and, for the Back button, as the first entry under OTHER ACTIONS, so it can be assigned to any button (this PC has it on both the Thumb button and the Forward button). Selecting it expands the row under a teal bar: text "Choose a preset or select custom to create your own.", a dropdown with the preset name, and five read-only rows, each with an arrow icon, a small caps trigger and the action name in bold.
- **Triggers (all presets):** HOLD + MOVE LEFT (←), HOLD + MOVE RIGHT (→), HOLD + MOVE UP (↑), HOLD + MOVE DOWN (↓), CLICK (○). The device-page callout for the button reads "Gestures / <preset name> / Thumb button".
- **The eight presets** (dropdown order; the list scrolls, Custom is last), observed by selecting each one:

  | Preset | Left | Right | Up | Down | Click |
  |---|---|---|---|---|---|
  | Virtual desktops | Desktop left | Desktop right | Start menu | Show/hide desktop | Task view |
  | Media controls | Previous | Next | Volume up | Volume down | Play/Pause |
  | Windows management | Snap left | Snap right | Maximize window | Show/hide desktop | Switch application |
  | App navigation | Switch application | Switch application | Start menu | Show/hide desktop | Switch application |
  | Zoom / Rotate | Rotate | Rotate | Zoom in | Zoom out | Zoom reset |
  | Pan | Pan | Pan | Pan | Pan | Middle button |
  | Arrange windows | Snap left | Snap right | Maximize window | Minimize window | Switch application |
  | Custom | Do nothing | Do nothing | Do nothing | Do nothing | Do nothing |

  (Left and right "Switch application" in App navigation, and "Rotate" / "Pan" in several directions, show the same label for different directions; whether the underlying actions differ by direction was not tested because gestures were not performed.)
- **Custom (selected from the dropdown, all five rows start as "Do nothing"):** clicking any of the five rows opens a separate full screen titled **"Custom gestures"** (back arrow + title top left). Left area: the mouse picture in the middle with four direction callouts around it (up above, left, right, down below, each with a small arrow glyph between callout and mouse) and a fifth callout for CLICK just below the thumb-button circle; hint text at the bottom, "Hold the button and move the mouse". Each callout shows the action name in a black chip with white bold text. Clicking a callout selects it (chip turns solid teal with dark text; for CLICK the circle on the thumb button turns teal too). The right side keeps the normal **Actions panel** (search, RECOMMENDED: Task view, Show/hide desktop, Screen capture, Print screen, Switch application, Keyboard shortcut, Show Actions Ring [NEW]; OTHER ACTIONS: Do nothing, Action center, Add desktop, Advanced click, Back, Brightness down/up, Calculator, Close desktop, ...). It has no Gestures entry and no Smart Actions group. The list jumps to the selected direction's current action (shown with the teal bar and a filled radio). Picking an action applies at once (the chip text changes, no confirm). The back arrow returns to the device page with the Actions panel still open and the dropdown showing "Custom"; the callout now reads "Gestures / Custom / Thumb button".
- **Restored afterwards:** everything touched was put back (Thumb button = Virtual desktops preset, the test assignment on "up" set back to Do nothing); nothing was changed on the Forward or Back buttons. Not explored: gestures actually performed with the mouse, the Keyboard shortcut capture inside a custom gesture, per-app gesture sets (Chrome/Edge tabs), and whether other devices show other presets.
- **Clone now follows this (Update 21):** `src/app/pages6.rs` and `GESTURE_PRESETS` in `app.rs`. The Actions panel shows, directly under the selected "Gestures" row, the text "Choose a preset or select custom to create your own.", a dropdown with the eight names above, and five touching boxed rows (arrow glyph, small-caps trigger, action name). Rows are only clickable for Custom; clicking one opens the "Custom gestures" screen (back arrow + title, mouse picture with a callout per direction and for the click, small arrows, the hint "Hold the button and move the mouse", the Actions panel without Gestures/Smart Actions and with "Do nothing" first under OTHER ACTIONS). Picking an action applies at once; the back arrow returns to the Actions panel; closing the panel leaves the screen. The device-page callout reads "Gestures / <preset> / Thumb button". The preset and the Custom actions are saved per tab (Global and each app tab) in `app-tabs.json` (`gpreset`, `gcustom`), shared by all buttons set to Gestures. Verified in screenshots: all eight presets in the dropdown, the rows, the Custom screen, an assignment (up = Switch application), going back, and the saved values. **Not done:** the list does not scroll to the selected action when a callout is selected (the original does), the original's panel header has no close ×, and the clone's rows are not tested against a keyboard-only flow.
- **Differences in the clone (fixed in Update 21, kept here as the record):** the clone's Gestures preset list has 7 entries and no Custom; only Virtual desktops, Media controls and Windows management have their own mappings (and those differ from the table above: e.g. "Previous track", "Maximize", the Windows management CLICK); the rest fall back to Virtual desktops' text; there is no Custom gestures screen and the rows are plain text, not boxed rows with arrow glyphs.
- **Clone, device names:** the first HID++ scan can take several seconds on a cold start, so the sample names ("Sample mouse") showed meanwhile. The last readings are now saved to `%LOCALAPPDATA%\logi-clone\live-cache.json` and shown at once; with no cache the title stays empty until the first scan ends (about 5 s measured) instead of showing a sample name; a device that does not answer keeps its last known entry. Measured: with the cache "MX Master 3" is on screen at the first capture, 1 s after launch.

**Update 29 (mouse Settings re-observed; nothing was changed)**
- **Page (observed, MX Master 3):** same frame as the keyboard's Settings: title, left menu BUTTONS / POINT AND SCROLL / FLOW / SETTINGS (SETTINGS teal), one scrolling column on the right with a teal scrollbar, no application tabs, no mouse picture; the battery pill bottom left shows no percentage. Sections:
  - **ABOUT:** bold "Firmware version 19.1.15", "You have the latest version!", teal CHECK FOR UPDATE; **Support** "Visit **MX Master 3 support page** for more information."; **Feature tour** "Get a quick overview of your device feature" with LAUNCH FEATURE TOUR. **No serial number** line (the keyboard has one).
  - **GENERAL:** one toggle, **"Swap left/right buttons"** (off here; not changed because it takes effect on the real mouse).
  - **OTHER:** identical to the keyboard's: "Automatically backup all devices" toggle (on) with the cloud text and "Last backup on <date> at <time> (<n> hour ago)"; Restore backup / RESTORE SETTINGS FROM BACKUP; Restore to Default / RESET TO DEFAULT SETTINGS; Remove device (same warning text) / REMOVE DEVICE. The restore dialog and the two destructive dialogs were not opened again (the first was seen on the keyboard; the others never).
- **Clone:** the mouse page uses the same code as the keyboard's, so after Update 28 it already has the matching texts, no serial line and "Swap left/right buttons". Remaining difference: "Last backup: none yet" (the clone makes no backups) and the fixed 19.1.15-style firmware text comes from the live device (matches). Checked on screen afterwards (Update 30): everything matched except that "Swap left/right buttons" started switched on (the flag defaults were shared with the keyboard); it now starts off, as observed. The page is otherwise identical to the original apart from the "Last backup" line, which stays "none yet".

**Update 27 (keyboard Settings re-observed; nothing was changed)**
- **Page (observed, MX Mechanical):** title and left menu as on the other keyboard tabs, SETTINGS filled teal; no application tabs and no keyboard picture. One scrolling column on the right half with a thin teal scrollbar at the far right. Sections, top to bottom:
  - **ABOUT:** bold "Firmware version 71.3.21", "You have the latest version!", teal **CHECK FOR UPDATE**; bold "Serial number: <number>" with a small teal copy icon on the right (not clicked, to keep the clipboard untouched); **Support** "Visit **MX Mechanical support page** for more information." (teal link); **Feature tour** "Get a quick overview of your device feature" with teal **LAUNCH FEATURE TOUR**.
  - **GENERAL:** toggle **"Always keep the keyboard in Windows layout"** (on here); toggle **"Use F1, F2, etc. keys as standard function keys"** (off here) with the note "Press Fn + Esc to toggle this setting anytime."; **Disabled keys** with "Check the keys you want to disable." and five checkboxes (all unchecked here): Num lock, Caps lock, Scroll lock, Insert, Windows/Start key. The checkboxes and toggles were not changed.
  - **OTHER:** toggle **"Automatically backup all devices"** (on) with "Automatically backup all your device settings to the cloud" and "Last backup on <date> at <time> (<n> minutes ago)"; **Restore backup** "Restore settings from a backup for your device" and teal **RESTORE SETTINGS FROM BACKUP**; **Restore to Default** "Restore user device settings to their Default." with teal **RESET TO DEFAULT SETTINGS**; **Remove device** "The device will not be reconnected automatically. You will have to pair the device again to use it." with teal **REMOVE DEVICE**.
  - **RESTORE SETTINGS FROM BACKUP (opened, then closed with ×):** modal "Choose the backup to restore" with × top right, label THIS COMPUTER and a scrolling list of cards (radio, computer name, computer model, date/time and "(n hours ago)"; the first is selected = teal fill), a divider and a wide teal **RESTORE BACKUP** button (dimmer teal here). Same dialog as the mouse's. RESET TO DEFAULT SETTINGS and REMOVE DEVICE were **not** opened (they change the device).
- **Clone, fixed afterwards (Update 28, `device_settings` in `pages.rs`, `restore_dialog` in `pages6.rs`):** keyboard and mouse Settings now use the observed wording, the copy icon next to the serial number (copies the placeholder serial "SN-0000-DEMO"), the "Check the keys you want to disable." line with the five checkboxes, "Automatically backup all devices" with the cloud wording, and the Restore backup / Restore to Default / Remove device blocks with their teal links. RESTORE SETTINGS FROM BACKUP opens the "Choose the backup to restore" modal (one card for the current settings, × / Esc / RESTORE BACKUP close it; nothing is restored). RESET TO DEFAULT SETTINGS and REMOVE DEVICE do nothing (the original's dialogs were not looked at). Disabled-key checkboxes are not saved and do not disable any key. "Last backup" still says none yet (the clone makes no backups). Checked in screenshots: the top half of the page and the dialog; the lower OTHER blocks were not captured. Test aid: env `LOGI_CLONE_RESTORE=1` opens the dialog at start.
- **Clone before the fix (kept as the record):** shows ABOUT (firmware, CHECK FOR UPDATE, a fake serial "SN-0000-DEMO" without a copy icon, support line, feature tour), but GENERAL has other wording ("Keep the Windows key layout", "...as standard function keys", "Press Fn + Esc to switch this any time.") and only the heading "Disabled keys" without its help line and the five checkboxes; OTHER has different texts (a local-file backup, "Last backup: none yet") and ends at a bare "Restore backup" heading: no RESTORE SETTINGS FROM BACKUP link or dialog, no Restore to Default, no Remove device.

**Update 25 (keyboard Easy-Switch re-observed)**
- **Page (observed, read only; the computer tiles were deliberately not clicked because that switches the keyboard to another computer):** title "MX Mechanical", menu KEYS / BACKLIGHTING / EASY-SWITCH / SETTINGS, no application tabs. A black card titled **"Easy-Switch"** sits over the middle of the keyboard picture (it hides the left half of the keys). Its body lists the three paired computers: number (1-3), a small computer icon and the computer's own name; the **connected one is teal** (number, icon and name), the others white. A divider, then the teal link **CONFIGURE**. On the keyboard picture the key of the current slot (the "1" Easy-Switch key) has a teal outline. No hover effect on rows or keys; right-click does nothing.
- **CONFIGURE (observed):** the view changes: the keyboard picture moves to the left half, the card and the left menu and title disappear (only the back arrow stays), and a right panel titled **"Easy-Switch"** opens:
  - Three tiles, one per slot: a square with the number (teal fill for the current slot, white outline for the others) and beside it the computer name with a small grey line: current one "Windows 11.0 | Bluetooth", the others just "Bluetooth".
  - A divider, then **"Link compatible devices"** with the text "Link your mouse and other devices so they switch together when you use your keyboard's Easy-Switch keys." and a teal bold **Learn more** link.
  - Label **COMPATIBLE DEVICES**, then a cream box with brown text: bold "No compatible devices found!" and "We weren't able to locate any compatible devices connected to your computer. Please check they're connected and try again".
  - Esc closes the panel and returns to the Easy-Switch page. Rename, switching by tile click, and a list of compatible devices (shown when a device such as a mouse is linked) were **not observed**.
- **Clone, fixed afterwards (Update 26):** the page card now lists this computer's own name (slots 2 and 3 stay "Computer 2/3", the clone cannot read them), icons, teal for the current one and no hover effect; the current slot's Easy-Switch key is outlined teal on the picture; CONFIGURE shows the picture in the left half with only a back arrow (title, menu and tabs hidden), and the right panel has the numbered tiles ("<OS> | Bluetooth" under the current one), the divider, "Link compatible devices" text with Learn more, COMPATIBLE DEVICES and the cream box with both sentences. The tiles stay clickable to choose the slot per tab (clone-only, mocked). Checked in screenshots of both views; Learn more does nothing, and the back arrow while the panel is open closes the panel (the original's behaviour there was not tested).
- **Clone before the fix (kept as the record):** the page card says "This computer / Computer 2 / Computer 3" with the current one teal and a CONFIGURE link, and the panel has numbered tiles; differences to the original: real computer names instead of placeholders, the "Windows 11.0 | Bluetooth" line, the card sits over the keyboard (clone: beside it), the back-arrow-only layout while the panel is open, the new explanation text and the cream "No compatible devices found!" box with its second sentence. The clone's per-app "which computer" choice (Update 12) has no counterpart in the original.

**Update 24 (Spotlight Effects cards; clone)**
- Built in `src/app/pages6.rs` (`spotlight_block`): under the selected "Spotlight Effects" row, a teal-bordered hint box and three cards, each with a checkbox, a name and a chevron (the header toggles the card, the checkbox switches the effect on or off). Highlight (on, open by default): preview, Contrast 80 %, Size 43 %. Magnify: preview, rainbow "Magnifier color" slider, Size 43 %. Laser: preview, rainbow "Laser color" slider, Size 12 %. The callout reads "Spotlight Effects / <enabled effects>". Checked in screenshots: hint, Highlight open/collapsed, Magnify open; Laser, the sliders and the chevron flip (fixed afterwards) were not looked at.
- **Differences:** the previews are drawn stand-ins (dusk sky, mountain, effect circle), not Logitech's pictures; the hint is not bold on "Press and hold" / "double-click"; the effects do nothing on the pointer. **Saved:** which effects are on, which cards are open and the six slider values are written to `%LOCALAPPDATA%\logi-clone\spotlight.json` (one set for the whole app, not per button or per app tab) when something changes, after a slider drag ends; verified with a fresh start (Highlight switched off stayed off and the callout read "None").

**Update 23 (keyboard Backlighting re-observed in full; Spotlight Effects; clone)**

- **Page (observed):** title "MX Mechanical", left menu KEYS / BACKLIGHTING / EASY-SWITCH / SETTINGS, **no application tabs** on this page. Two callouts above the keyboard: "Backlighting / Time Duration: 30 sec / Brightness: Auto" and "Backlighting Effects / Pattern: Static". Two keys on the picture are outlined in white (the key at the right end of the F row and the Fn key, the "Fn + Lightbulb" shortcut); they turn teal on hover and do nothing on click. With the lights on the keyboard picture is dark; switched off it shows plain grey keys.
- **Flow:** clicking either callout opens the right panel titled **"Modify Settings"** on its own view and fills that callout teal (the other stays black); the panel scrolls; a click on empty space left of the panel closes it (Esc did not seem to). The two views:
  - **Backlighting view:** *Backlighting* toggle. *Backlighting Duration* slider with a readout, **41 stops: 5 sec to 55 sec in 5 s steps, then 1 min to 30 mins** (default 30 sec; seen: 5 sec, 25 sec, 50 sec, 4 mins, 10 mins, 17 mins, 24 mins, 30 mins). Hint under it: "This duration optimizes power consumption for longer battery life." (most positions), "This duration will use a moderate amount of battery life." (seen at 10 mins only), and from about 24 mins up a **cream warning box** with brown text "This duration may affect the length of your device's battery life." (the exact thresholds were not mapped). *Automatic Brightness* toggle (default on); switched off it shows **MANUAL BRIGHTNESS** with "Level n" and a slider of **8 stops, Level 0 to Level 7** (default 4, small tick marks between stops) and a cream box "Disabling automatic brightness may impact the visibility of keys in certain environments"; the callout then reads "Brightness: Level 4". *Battery saving mode* toggle (default **on**) with "Automatically turns off backlighting when battery level drops below 10%.". Then a grey box "This will restore both brightness and backlighting to defaults" and **RESET BACKLIGHTING**, disabled (dim) while everything is at its default, active once anything differs (the pattern counts too).
  - **Effects view:** heading "Backlighting Effects", text "Choose between different backlighting effects for your keyboard by pressing "Fn + Lightbulb" keys or choose from the list below", radios Static (default), Contrast, Breathing, Waves, Reaction, Random; the keyboard picture changes to show the pattern (Waves, Reaction ripples) and the callout reads "Pattern: <name>"; same reset box and button underneath. No further options per pattern.
  - **Backlighting off:** the callouts read "Backlighting / Disabled" and "Backlighting Effects / Disabled"; the duration block (title, slider, hint) greys out; Automatic Brightness and Battery saving stay usable; RESET becomes active.
  - Restored afterwards (backlighting on, 30 sec, auto, level 4, battery saving on, Static).
- **Spotlight Effects action (observed on the Back button, restored to Back afterwards):** it is in RECOMMENDED for Middle button, Shift wheel mode, Forward and Back, just above Show Actions Ring. Choosing it makes the row teal and opens, inside the list: a bordered hint "**Press and hold** the mouse button to move the on-screen pointer effects. While keeping the device steady, **double-click** to toggle between multiple effects." and three collapsible effect cards, each with a checkbox, a name and a chevron: **Highlight** (checked, expanded: preview picture, Contrast 80 %, Size 43 %), **Magnify** (unchecked: preview, "Magnifier color" rainbow slider, Size 43 %), **Laser** (unchecked: preview with a red dot, "Laser color" rainbow slider (red), Size 12 %). Callout: "Spotlight Effects / Highlight / Back button" (names the enabled effect).
- **Clone:** both views rebuilt after this (panel title, texts, 41-stop duration, 0-7 manual level with ticks, cream notices, reset box and button covering both views and the pattern, disabled state, "Disabled" callouts, hover-only outlined keys, battery saving on by default, teal-filled selected callout with dark text). Spotlight Effects is now in the Recommended lists of the four buttons. **Deviations kept:** application tabs still show on this page (requested earlier); the keyboard picture does not animate patterns; the Spotlight Effects detail cards (Highlight/Magnify/Laser) are now built (see Update 24); clicking empty space does not close the panel; the thresholds of the duration hints are my approximation.

**Update 22 (callout labels are clickable; Gestures on the Back button; clone)**

- **Labels act like their circles (observed, MX Master 3):** on the Buttons page and on Point and scroll, clicking a callout label (not only its circle) selects that button/setting and opens the right-hand panel (Actions, or Scroll wheel / Thumb wheel / Pointer speed). Hover turns the label text teal; the selected label gets a teal fill with dark text and its circle turns teal. Esc closes the panel.
- **Gestures on the Back button (observed):** the Back button's recommended list is Back, Copy, Volume down, Undo, Keyboard shortcut, Spotlight Effects, Show Actions Ring; Gestures is not recommended there, so it is the first row of OTHER ACTIONS (before Action center, Add desktop, ...). Choosing it gives the callout "Gestures / Virtual desktops / Back button", and the preset dropdown plus five rows open under the Gestures row. No "already used" warning appears although the Thumb and Forward buttons use Gestures too. Restored to Back afterwards.
- **Clone:** labels clickable with the same hover/selected look (`label_click` in `pages.rs`); Gestures heads OTHER ACTIONS (and appears in search results) for buttons where it is not recommended; the duplicate-action warning skips Gestures. Not observed / not done: the Back list of the clone shows "Show Actions Ring" instead of Spotlight Effects (copied from older notes, unverified).

**Update 19 (text and icon sizes brought closer to the original; clone)**
- **Method:** the same screens were measured in the original and in the clone at the same window width (width of a text or icon as a share of the window). Most text matched within 5-7 %; the exceptions were the left navigation labels (about +16 %), the Select Applications rows (text about +18 %, checkbox about +33 %), the Home greeting (about +13 %), ADD DEVICE (+9 %), the panel title (+7 %) and the Home top-bar icons (avatar +27 %, gear +25 %, updates and actions icons about +20 %). The device title, the callouts and the panel row heights already matched.
- **Changes:** (1) the bundled Outfit font is drawn at 93 % of its nominal size everywhere (it has larger letterforms than the original's typeface); (2) navigation labels 17 → 15.5; (3) Home greeting 38 → 36; (4) Home top-bar icons drawn about 18 % smaller (avatar, gear, updates, actions, the "+" of ADD DEVICE); (5) application list rows: text 17 → 15.5, checkbox 20 → 15, icon 30 → 28, tighter spacing. Row heights, window size and the device pictures are unchanged.
- **Checked** in screenshots of Home, the mouse page, the Select Applications panel, Settings, Add device and Smart Actions. Dialogs, the Action Ring editor and the installer pages were not re-measured; they only get the global 93 %.

**Update 18 (separate per-app profiles for Point and scroll; clone)**
- **What changed:** the mouse's Buttons page and Point and scroll page used to share one row of application tabs and one selected tab. Point and scroll now has its own: its own list of apps, its own selected tab (starts on Global) and its own settings per tab. Internally there are three "profile spaces": 0 = mouse Buttons, 1 = keyboard (Keys, Backlighting, Easy-Switch share it), 2 = mouse Point and scroll. The "+" opens the Select Applications panel for the space of the page being shown, and the apps already added there are hidden from it.
- **Migration:** a saved file from before this change (one mouse tab list) is read so that Point and scroll starts as a copy of the mouse's tabs, with the Point and scroll values each had; afterwards the two lists are independent. The file now has three entries under `devices` (Buttons, keyboard, Point and scroll). Button assignments stay with the Buttons space; Point and scroll values stay with the Point and scroll space.
- **Verified** (on a test file; the user's own file was backed up and restored afterwards): on Buttons selecting Brave leaves Point and scroll on Global; removing Brave on Point and scroll leaves it on Buttons; the migrated Brave value (smooth scrolling On) shows on Point and scroll while Global shows Off. **Not checked:** adding a different app only on Point and scroll through the panel, and a restart after the new format was written.

**Update 17 (device names and Home hover; clone)**
- **Names:** the device reports "Wireless Mouse MX Master 3"; the app now shows only the model, "MX Master 3". Leading words that say how it connects or what it is (wireless, bluetooth, mouse, keyboard, trackball, illuminated, ergonomic) are dropped; "MX Mechanical" is unchanged. Applies to the device page header, the intro page title and the support-page link.
- **Home hover:** the teal border around a device on hover is gone. Instead the device grows about 5 % with an ease-out over ~140 ms and eases back when the pointer leaves (the pointer cursor stays). Whether the original does anything on hover was not re-checked; this follows the request.

**Update 16 (backlighting pop-ups separated; clone)**
- The keyboard's Backlighting page had two label boxes ("Backlighting", "Backlighting Effects") that both opened one panel ("Modify Settings") holding everything. Now each box opens its own panel, and the box whose panel is open stays outlined: **Backlighting** (on/off, duration, automatic brightness and manual level, battery saving mode, RESET BACKLIGHTING) and **Backlighting Effects** (the six patterns under "PATTERN"). RESET BACKLIGHTING no longer changes the pattern. The panel titles are my wording; the original's single "Modify Settings" panel was observed, the split is a requested deviation. Checked in screenshots of both panels; clicking the boxes was not exercised.

**Update 15 (HID++ research: what the protocol does, what Options+ collects, first use in the clone)**
- **Also changed:** the CUSTOMIZE button is gone from the mouse Buttons page and the keyboard Keys page (deviation from the original, which has it). Buttons and keys are opened by clicking the circle on the mouse or the outlined key.
- **Scope and safety:** done on this PC with the user's own devices, read-only. The probe only sent queries (protocol version, feature table, name, firmware, battery); nothing that changes a setting. Code: `tools/hidpp_probe.cs` (PowerShell probe) and `src/hidpp.rs` (the app). No traffic capture, no decompilation, no decryption of Logitech's stored data.
- **Transport (observed):** both devices are on Bluetooth LE and show up as HID interfaces with a vendor-defined collection, usage page `0xFF43`, usage `0x0202`, 20-byte input and output reports (the HID++ "long" report, report ID `0x11`). MX Master 3 = USB PID `0xB023`, MX Mechanical = `0xB366`; both answer `IRoot.GetProtocolVersion` with HID++ **4.5**. Two USB receivers (PIDs `C52B`, `C548`) also expose HID++ pages (`0xFF00`, usages 1/2/4 = 7-, 20- and 32/64-byte reports); no device is paired to them here, and they were not queried. Device index for a direct (Bluetooth) device is `0xFF`; behind a receiver it is 1-6.
- **Message format (observed and consistent with the public HID++ 2.0 description):** `[0x11, device index, feature index, (function << 4) | software id, 16 parameter bytes]`. The feature index is not fixed: `IRoot` (index 0) function 0 `GetFeature(id16)` returns the index this device uses; `IFeatureSet` (0x0001) lists every feature (count, then id/flags/version per index). Errors come back as `[0x11, idx, 0xFF, feature index, function|sw id, code]`. Several programs may keep the same interface open at once; replies are not stolen (Options+ was running during all probes).
- **Feature tables read from the devices:**
  - *MX Master 3* (30 entries): 0x0001 FeatureSet, 0x0003 DeviceFWVersion, 0x0005 DeviceNameType, 0x1D4B WirelessDeviceStatus, 0x0020 ConfigChange, 0x0021 UniqueIdentifier, 0x0007 DeviceFriendlyName, **0x1000 BatteryStatus**, **0x1B04 ReprogControlsV4** (button remapping/diverting), **0x1814 ChangeHost** (Easy-Switch), 0x2250 AnalysisMode, **0x2201 AdjustableDPI**, **0x2110 SmartShift**, **0x2121 HiResWheel**, **0x2150 ThumbWheel**, 0x2251 and 0x00C2 (not identified), plus 14 hidden engineering entries (0x1802/1803/1806/1813/1805 OobState/1830 PowerModes/18A1 LEDControl2/1E00 EnableHiddenFeatures/1EB0/1861/9300/9001/9205). Reported: name "Wireless Mouse MX Master 3", firmware entities BOT 95.01 build 0015, MPM 19.01 build 0015 (shown as 19.1.15), battery 100 % (status 0).
  - *MX Mechanical* (32 entries): same core, **0x1004 UnifiedBattery**, 0x1B04 v5, 0x1814 v2, **0x1815 HostsInfo**, **0x1982 BacklightV2**, 0x40A3 FnInversion, 0x4220 LockKeyState, 0x4521 DisableKeysByUsage, 0x4531 MultiPlatform, 0x4540 KeyboardLayout, 0x1602 (not identified), plus hidden engineering entries. Reported: name "MX Mechanical", firmware BL1 45.00 build 0016, RBK 71.03 build 0021 (shown as 71.3.21), battery 80 %.
  - The "Firmware version 71.3.21 / 19.1.15" texts in the clone's device Settings page match these exactly, so the earlier mock values were real readings.
- **What Options+ does with the protocol (static, from `logioptionsplus_agent.exe`):** its device layer (`devio`) contains **148 HID++ feature classes** (IRoot, FeatureSet, battery 0x1000/0x1001/0x1004, ChangeHost, SpecialKeys 0x1B04 and relatives, SmartShift 0x2110/0x2111, HiResWheel, Thumbwheel, AdjustableDPI 0x2201/0x2202, ReportRate 0x8060, OnboardProfiles 0x8100, Backlight 0x1981-0x1983, PerKeyLighting 0x8080, Gestures 0x6500 family, DFU control 0x00C0-0x00D1 for firmware updates, Sidetone/Equalizer/microphone features for headsets, force-feedback features for wheels) and the transports `BluetoothMicrosoftBus`, receiver buses, a combiner bus and a separate "Centurion" packet layer for newer headsets/earbuds. It maps HID++ errors to named exceptions (busy, not connected, not authorized, invalid feature/function/param, timeout...), and opens devices through the usual HID calls (attributes, caps, link-collection nodes). Button remaps are done by diverting buttons through 0x1B04 and acting in software; per-app profiles are chosen in software from the foreground window (SetWinEventHook, process watcher), not stored on the device.
- **What is collected (evidence, not a full list):** (1) `device_analytics_config.json` in the depot is headed "button click analytics tracking": per keyboard model it lists control IDs and button names whose clicks are counted. (2) The agent has an analytics service with endpoints `/analytics/collect_host_info`, `/analytics/send_event`, `/analytics/data`, `/analytics/status`, a "device_analytics_collection" setting and `_enable_control_analytics`, a `scarif` telemetry job with a submission interval, a consent object (`pipl ConsentStatus`) and Sentry crash reporting (`sentry-native`, crash envelopes). (3) It can reach, among others, `datapipeline.logitech.io`, `util.logitech.io`, `flow.logitech.io`, `device-recommendation.logitech.com`, `cpgbackup.logitech.com`, `accounts.logi.com`. (4) Queued events sit in `C:\ProgramData\Logishrd\LogiOptionsPlus\analytics\<id>\batch\...\ev*.json` (65 small files here): they are **not JSON**, start with a `SEFH` header and are encrypted, so what they contain was **not read**. The exact fields sent, and whether a given one is sent on this PC (the consent state), are therefore **not known**.
- **First use in the clone (`src/hidpp.rs`):** a background thread scans for HID++ Bluetooth interfaces at launch and every 30 s and queries name, type, firmware and battery. The device pages and Home now show the real name ("Wireless Mouse MX Master 3"), real battery and real firmware; when a device is not found the sample values remain. Matching to the two sample slots is by device type (keyboard / mouse). Verified on this PC. Not done: USB receiver / wired devices (needs device index 1-6 and pairing queries), Linux/macOS, charging indicator in the UI, reacting to notifications (battery events are pushed by the device on the same channel).
- **Not implemented on purpose:** anything that writes (diverting buttons, SmartShift, DPI, thumb wheel, backlight, host switching, firmware). Real remapping would need 0x1B04 diversion plus a global input hook, and it would compete with Options+ for the same device state, so it needs a decision from the user first.

**Update 14 (no confirmations on add/remove of an app tab, real Store app icons; clone)**
- **Deliberate deviations from the original** (the original shows both dialogs, see 4.x and the table of dialogs): confirming apps in the Select Applications panel now just adds the tabs (no "Device configured" message), and the × on a tab removes it at once (no "Remove custom settings?" question). Removal also deletes that tab's settings; if the removed tab was not the selected one, the selection stays where it was (it used to jump to Global). The removal is not undoable.
- **Icons:** Store apps used to show a coloured letter tile. The scan now reads each package's manifest and copies the best list logo (nearest size at or above 48 px, unplated variant preferred, high-contrast variants skipped) into `%LOCALAPPDATA%\logi-clone\icons`. 38 of 39 entries on this PC have a real icon. **Photos still shows a tile:** its logo is not a file on disk (it lives in the package's resource index). Desktop apps use the icon of their exe, as before. The cache format version went to 2 so old caches (without icons) are ignored.

**Update 13 (application list is cached; clone)**
- **Problem:** the Select Applications panel ran a full scan (about 4 s here, mostly PowerShell and the Store app query) every time it opened, as the original does.
- **Change (deliberate deviation from "rebuilt every time", Update 8):** the result is saved to `%LOCALAPPDATA%\logi-clone\apps-cache.json` with a timestamp and a fingerprint of the Start Menu folders. Opening the panel shows the cached list at once. If the cache is older than 10 minutes, or the Start Menu folders changed, a rescan runs in the background and the list is replaced when it finishes (Store-app changes are picked up by the 10-minute limit). With no cache the panel still shows "Looking for installed applications..." until the first scan ends. The app also starts a background scan at launch when the cache is missing or stale, so the first open is normally instant. One scan runs at a time; a second request waits and reuses the result.
- **Measured:** no cache → "Looking..." for about 4 s, then the list; with cache → the full list is visible about 3 s after process start (that includes window start-up), no scanning wait. Not tested: a stale cache being replaced while the panel is open, and Linux/macOS.

**Update 12 (per-app Backlighting and Easy-Switch on the keyboard; clone)**
- **Tabs on more pages:** the keyboard's application tab row now also shows on the Backlighting and Easy-Switch pages (still not on Settings or Flow). The selected tab is shared by the keyboard's three pages, like the mouse's two.
- **Backlighting per app:** on/off, duration, automatic brightness, manual level, battery saving mode and the pattern are stored per tab (Global and each keyboard application tab); the RESET BACKLIGHTING button resets only the selected tab. Verified: Obsidian tab with Waves + battery saving, Global still Static, same after a restart.
- **Easy-Switch per app (my interpretation, not observed):** the original's Easy-Switch is hardware pairing of three computers and has nothing per app, and the clone's page had nothing editable. To give a per-app profile something to hold, the three computers on the page and in the CONFIGURE panel can now be chosen, and the chosen one (1-3) is remembered per tab. It is mocked: nothing is switched, and the names/OS lines are still fixed text. Verified: Obsidian tab = Computer 3, Global = This computer, saved across a restart (Easy-Switch alone was only checked within one run plus the saved file).
- **File:** each tab's entry gains `bl` (6 numbers: on, duration, auto, manual level, battery saving, pattern index) and `es` (0-2); `null` = defaults.

**Update 11 (per-app Point and scroll, separate tabs per device, "+" position; clone)**
- **Point and scroll per app:** scroll direction, smooth scrolling, SmartShift and its sensitivity, scroll mode, thumb wheel speed/direction and pointer speed are now stored per tab (Global and each application tab of the mouse), not once for the whole mouse. Edits go to the selected tab; a tab with no edits shows the defaults. Verified: Brave tab with Smooth scrolling on, Global still Off, and the same after a restart. Whether the original keeps these per app was **not observed**; this follows the request.
- **Separate tabs per device:** the mouse and the keyboard each have their own row of application tabs, their own selected tab and their own settings (the earlier build shared one list). Verified with different apps on each device. Reasoning only, not observed: the original's per-app profiles are per device. Old saved files (one shared list) load as the mouse's tabs.
- **File format:** `app-tabs.json` is now `{ global: { hotspots, keys, ps }, devices: [ { tabs, assign }, { tabs, assign } ] }` (`ps` = the 8 Point and scroll values, `null` = defaults); the older forms are still read.
- **"+" position:** it sits one tab-width (48 units) after the last tab instead of at the window edge: x = 1149 normally and x = 718 with a side panel open (both measured from the original), so the row stays left of the panel and stays usable. The "ADD APPLICATION" text label used to be drawn off-canvas (x > 1216) and never showed; it is gone and the "+" has a hover tooltip "Add application" instead. While the Select Applications panel is open the "+" is underlined.

**Update 10 (per-app button assignments in the clone, `Documents\logi-clone\app`)**
- **Behaviour:** the Global tab and every application tab each keep their own button assignments (6 mouse buttons per device, 13 programmable keys). Selecting a tab shows that tab's assignments on the device picture; choosing an action in the Actions panel changes only the selected tab. A new application tab starts with the defaults (what a fresh Global shows), not a copy of Global: whether the original copies Global at creation was **not observed**. Switching tabs clears the current button selection and closes the Actions panel; removing a tab deletes its assignments.
- **Saved:** `app-tabs.json` is now `{ global, tabs, assign }` (assignments keyed by the app's key; the first, array-only form and a file with a byte-order mark are still read). Global assignments are saved too, which they were not before.
- **Layout fix found while testing:** with a side panel open the tab row used to slide under the panel; it now sits to the left of the panel (right edge at x = 676 on the 1216-wide canvas), so tabs can be switched while editing. The "+" label is hidden then, as before.
- **Checked:** Brave tab → Wheel button = Task view → Global still shows Middle button → back on Brave shows Task view → after a restart Brave still shows Task view, Global still default. **Not checked:** keyboard key assignments (same code path), the Point and scroll settings (scroll direction, speeds and pointer speed are still shared by all tabs and not saved), and whether the original treats those per app.

**Update 9 (Select Applications panel in the clone, `Documents\logi-clone\app`)**
- **Built:** the "+" tab / ADD APPLICATION opens the panel; it replaces the earlier six made-up apps. `src/appscan.rs` plus two PowerShell scripts in `assets/scripts/` (`scan_apps.ps1`, `pick_app.ps1`, embedded and run from a temp file with `-File`; piping them through stdin silently fails without a console). Linux reads `.desktop` files; macOS lists `/Applications`; neither was run.
- **Rules copied from Update 8:** root-level `.lnk` files of both Start Menu folders (sub-folders skipped by default; `LOGI_CLONE_SCAN_SUBFOLDERS=1` includes them, which gives ~100 noisy entries), target must be an existing `.exe`, name from the exe description (else file name, first letter capitalised), Store apps by package name (`MicrosoftWindows.Client.*` shell packages left out; Netflix, Prime Video and Photos are included, unlike the original), alphabetical, apps that already have a tab are hidden, rescanned every time the panel opens, run on a background thread ("Looking for installed applications..." until done, about 4 s here).
- **Panel:** description line, greyed ticked Global settings, ALL APPLICATIONS (collapsible), rows with checkbox + icon + name (accent colour on hover and keyboard focus, focus ring), ADD OTHER APPLICATION (Windows file picker for an .exe, added ticked), CONFIRM / DISCARD once something is ticked. CONFIRM adds a tab with the app's icon (letter tile when there is none) and shows "Device configured".
- **Checked:** the list renders with icons (screenshots `app/shots/r5/`); ticking two apps, CONFIRM and the resulting two tabs worked; the file picker opens and closes cleanly on cancel. **Not checked:** choosing a file in the picker, tab removal with a real app, Linux/macOS, Store app icons (letter tiles only), and per-app button assignments (a tab shows the same buttons as Global).
- **Persistence (added later):** the tabs are saved to `%LOCALAPPDATA%\logi-clone\app-tabs.json` (key, name, icon path, store flag) when tabs are confirmed or removed, and loaded at start; check runs (`--screenshot`) neither read nor write it. Icon pictures now live in `%LOCALAPPDATA%\logi-clone\icons` (not Temp) so saved tabs keep them; a missing picture falls back to the letter tile. Verified: confirm two apps → file written → restart shows both tabs; remove one → file updated. The tabs are shared by both devices, and uninstalling deletes them with the rest of the data folder. Not saved: which tab was active, and anything per app (there are no per-app assignments yet).
- **Differences from the original:** Remote Desktop Connection, Steps Recorder and Windows Media Player are not listed (original's source unknown); the clone also lists Chrome and Edge because it starts with no tabs.

**Update 8 (how the "Select Applications" list is built; observed 2026-12-19)**
- **UI:** device page → "+" at the end of the per-app tab row opens a right-hand "Select Applications" panel: a ticked, greyed "Global settings" row, an "ALL APPLICATIONS" group (alphabetical, checkbox + icon + name, collapsible) and an "ADD OTHER APPLICATION" button. 38 rows on this PC. Apps that already have a tab (Chrome, Edge, Zoom) are not listed. The list is rebuilt each time the panel is opened (closing and reopening it picked up new shortcuts within seconds).
- **Code (strings in `logioptionsplus_agent.exe`, not decompiled):** class `logi::applications::applications_endpoint` with `scan_installed_applications_async` / `run_installed_applications_scan`, log lines "scan_installed_applications_async started / scheduled / get_installed_applications is done with %d apps / protobuf preparation is done / cancelled", helper `logi::util::application::application_path::get_installed_applications`, and `_remove_old_edge_from_installed_applications` (drops legacy Edge). Strings also reference `\Microsoft\Windows\Start Menu\Programs\`, `.lnk`, `...\CurrentVersion\Uninstall` (HKLM and HKCU), `...\App Paths`, `Windows.Management.Deployment.PackageManager` / `FindPackagesForUser` ("UWP scan faulted; skipping UWP detection"). The scan result is not stored in `settings.db`; the agent keeps it in memory and sends it to the UI. The agent's own log file was not found (only updater and installer logs exist under `C:\ProgramData\Logi\LogiOptionsPlus\Logs`).
- **Separate from the scan:** `depots\...\logioptionsplus\data\applications.json` is a catalog of 22 apps with ready-made presets (Chrome, Edge, Office, Adobe, Zoom, Teams, Spotify, WhatsApp, ...). Each has `detection` rules of three kinds: `winRegistry` (App Paths or product key + executable), `winExecutablePath` (path with `{ProgramFiles}`, `{ProgramFiles-x86}`, `{LocalAppData}`, `{AppDataRoaming}`) and `winStoreApp` (package name, publisher, exe). These decide whether a preset app is "installed"; they are not how the generic list is built.
- **Verified rules for the generic list (by adding and removing temporary shortcuts):** (1) Shortcuts directly in the root of the user or the all-users `Start Menu\Programs` folder are read. (2) Shortcuts in sub-folders are not: a shortcut to VLC in a user sub-folder (depth 1, depth 1 with same-named folder, depth 2, and `Accessories`) never appeared, while the same kind of shortcut to `7zFM.exe` in the root did (the existing all-users `7-Zip\` shortcut had not). (3) The target file must exist: a shortcut to the deleted `Cursor.exe` was skipped. (4) Name = the exe's version-info FileDescription (Start Menu name "Brave" → "Brave Browser"; `control.exe` → "Windows Control Panel"); with no description, the exe file name with the first letter capitalised and the rest lower-case (`CraftAnythingIcon.exe` → "Craftanythingicon", `logi-clone.exe` → "Logi-clone", `ZzProbeCopy.exe` → "Zzprobecopy"). The shortcut's own name is ignored. (5) Target location does not matter (a copy in a Temp folder was listed). (6) Windows Store apps are listed by package name (Calculator, Camera, Clock, Notepad, Paint, Terminal, Claude, EarTrumpet, Yubico Authenticator, ...). Not listed: Netflix, Prime Video, Photos, Click to Do, Get Started, Windows Backup (reason not determined). (7) Icons load after the row (the new 7-Zip row first showed a blank icon). Freshly installed logi-clone appeared as soon as its Start Menu shortcut existed.
- **Not explained:** Remote Desktop Connection, Steps Recorder and Windows Media Player are listed although their shortcuts are in sub-folders; their source was not found (not App Paths for mstsc/psr, not the run-history MuiCache). The App Paths and Uninstall registry strings exist in the binary, but no test isolated what each contributes to this list. "Add other application" (file picker) was not opened.
- **Live behaviour in the same agent:** `Process Watcher` uses `SetWinEventHook` (focus changes) and WMI (process start/stop; "WMI is unavailable... start and stop detection may be disabled, focus detection is unaffected"), `GetForegroundWindow`, `QueryFullProcessImageName`, and treats `applicationframehost.exe` specially (Store apps). This is how the active-app profile is chosen.
- **Clone implication:** Windows scan = root `.lnk` files of both Start Menu roots (resolve target, skip missing) + Store packages; name from version info with the file-name fallback; sort alphabetically; hide apps that already have a tab; rescan when the panel opens. Linux: `.desktop` files. Needs a decision whether to copy the "sub-folders are skipped" quirk (it hides apps such as VLC and 7-Zip unless they have a root shortcut); recommended to scan sub-folders instead, as a deliberate fix for 7.2.

**Update 7 (device images, `Documents\logi-clone\app`)**
- **Where the real app keeps its device art (read from the local install, not from screens):** `C:\ProgramData\LogiOptionsPlus\depots\<id>\<device>\manifest.json`. For the MX Master 3 (`mx_master_3`) it lists three resource keys: `device_image` → `front_core.webp` (top view; Home), `device_buttons_image` → `side_core.webp` (angled view; Buttons page) and `device_point_scroll_image` → `side_core.webp` (Point and scroll page), plus `image_metadata` → `core_metadata.json` and `onboarding_data` → `OnboardData.json`. Colour variants are `*_ext_1..3.webp`. The MX Mechanical folder holds `front.webp`, `static.webp` (flat top view, 2230×677), per-effect `.webm` backlight clips and Easy-Switch/Fn-key indicator images. Small list thumbnails are in `logioptionsplus\thumbnails\`. All are WebP with transparency. The contents of `core_metadata.json` (probably hotspot positions) were not read.
- **Clone now uses real pictures** instead of drawn shapes: `assets/devices/mx_master_3.png` (top; Home), `mx_master_3_side.png` (Buttons, Point and scroll) and `mx_mechanical.png` (keyboard everywhere, resized to 1600 px wide), converted from those WebP files with ffmpeg and embedded with `include_bytes!` (`device_texture` in `src/app.rs`). If a picture fails to decode, the old drawn shapes are used.
- **Overlays re-aligned by hand** to the pictures: the six mouse hotspots and the Point-and-scroll hotspots are placed from pixel positions in the side image (`mouse_px` in `pages.rs`); the 13 outlined keys are placed on the function row from pixel positions in the keyboard image. Because the row has 14 keys and the clone has 13 key names, F4 is skipped; the names were not re-matched to the pictured keys, so some may be off. Checked in screenshots of Home, Buttons, Point and scroll and the keyboard pages (`app/shots/r4/`).
- **Licensing:** these are Logitech's pictures, copied from the user's own install for a private build. Do not publish them; the public build still needs the neutral placeholder set from Step 1 (replace the three PNGs, same orientation and transparency). `assets/devices/README.txt` says this.

**Update 6 (Outfit font, `Documents\logi-clone\app`)**
- **Outfit Regular** is embedded in the program (`assets/fonts/Outfit-Regular.ttf`, loaded with `include_bytes!` in `install_fonts`, `src/app.rs`) and is first in the proportional font family, so it renders the same on every computer. The SIL Open Font License (`assets/fonts/OFL.txt`) and a notice (`README.txt`) ship alongside it. egui's built-in font stays behind it only as a fallback for symbols Outfit lacks.
- Checked on the home, device, Smart Actions, add-device and Action Ring screens: no clipped or overlapping text. Not checked: every dialog and every page of Application Settings.
- **Not done:** only the Regular weight is bundled, so text meant to be bold in the reference (buttons, tabs, headings) is not bolder than body text; adding Outfit Medium or SemiBold would need each such text to ask for it.

**Update 5 (UI refinement pass, `Documents\logi-clone\app`)**
- Compared 12 screens from the current build with this reference (screenshots in `app/shots/r2/`). Fixed: the Smart Actions TEMPLATES pill clipped its own label (pill now sizes to the text); the Forward button and Thumb button callouts on the mouse Buttons screen collided; the keyboard image touched the BACKLIGHTING nav pill when a panel is open; the Application Settings menu said "PLUGIN SERVICE" where the reference says "LOGI SERVICES".
- Added a visible keyboard-focus ring (2 px accent outline, deviation 5 in 7.2) to the device left menu, the Smart Actions menu, the Ring menu, hotspots, the back arrow and ring slots. Checked only by building, not by walking the Tab order.
- **Not changed (known differences from the reference):** the mouse illustration is a simple hand-drawn shape (replaced by real pictures in Update 7); Application Settings has no Color theme cards (dark only by decision); the pages still use egui's default font, not Outfit; Other Actions is a flat list without collapsible headers; hover and pressed states were not compared.

**Update 4 (global trigger and slot removal, `Documents\logi-clone\app`)**
- **Global shortcut (Windows only):** the Ring SETTINGS field records the combination you press (Backspace clears, ✕ clears) and registers it system-wide with `RegisterHotKey` on a background thread (`src/app/hotkey.rs`); it is saved to `%LOCALAPPDATA%\logi-clone\ring-shortcut.txt`. Verified: Ctrl+Alt+F9 pressed with Notepad in front opens the ring at the cursor, pressing it again closes it, and it also works while the logi-clone window is minimized (the window is restored off-screen without focus, then minimized again when the ring closes). Ctrl+Shift+F8 and Ctrl+Alt+F8 recorded and showed "Active".
- **Not done:** a mouse-button or device-button trigger ("Show Actions Ring" on a mouse button needs the HID++ backend, out of scope); Linux and macOS (the shortcut is stored but never fires there); running with the window closed (closing the window quits the app, so there is no background mode or tray yet); a shortcut already used by another program shows "already used" (untested).
- **Slot removal implemented** (see 4.4, 4.9, 7.2 row 11): Delete or Backspace, or ⋮ → Remove action; undoable.

**Update 3 (implementation status, `Documents\logi-clone\app`)**
- Step 6A (ring editor) rebuilt to this reference: tight 8-slot ring, line icons, popover, edit-icon dialog, plugin list, Add New Profile screen.
- Step 6B (pop-up ring window) built in `src/app/pages5.rs`, driven by `popup-ring.spec.json` (all values still **assumed**). Verified on Windows by capturing the real desktop: opens centered on the cursor, clamps at the monitor corner, arrow keys move the highlight (skipping empty slots), Enter runs and closes, Esc closes, an outside click closes, a bubble click runs and closes. **Not verified:** Linux X11, Wayland, multi-monitor clamp across different scale factors, the 120 ms / 90 ms animation timing, and any global trigger (the only trigger is the PREVIEW POP-UP RING button; actions are mocked).

**Test side effects left on the machine:** the Logi window is at its minimum size; `setBacklightLevelWithPowersave: false` and a Calculator entry remain in the settings database; the Chrome plugin was uninstalled through the app but its folder under `Loupedeck72\@_chromeextension\` was still on disk.

**Evidence index** (`screenshots` folder)

| File | Shows |
|---|---|
| 01 | mouse Scroll wheel panel |
| 02 | SmartShift off, scroll mode |
| 03 | Forward button reassigned |
| 04 | gesture preset Media controls |
| 05 | keyboard manual brightness |
| 06 | Actions Ring global ring |
| 07 | drag to an invalid target |
| 08 | profile ⋮ menu, Remove highlighted |
| 09 | Rename profile dialog |
| 10 | Chrome profile created |
| 11 | window at narrow width |
| 12 | remove last profile, uninstall plugin |
| 13 | after restart, CONFIGURING badge |
| 14 | picker, Other Actions list |
| 15 | picker, search with no results |
| 16 | keyboard shortcut field |
| 17 | Show Actions Ring help and link |
| 18 | add application, confirm/discard |
| 19 | Device configured dialog |
| 20 | Remove custom settings dialog |
| 21-23 | Flow step 1, searching, no computers found |
| 24 | Export save dialog |
| 25 | Import, Select application dialog |
| 26 | home at minimum window size |

---

# Recreation Action Plan

Goal: rebuild the Logi Options+ **interface** as a front end with mocked device data. Nothing in this plan reads or writes real devices.

## Build order (risk first) and milestones

| Milestone | Contents | Why this order |
|---|---|---|
| **M0 Risk spike** | Ring geometry, slots, drag and drop, undo/redo, a timing harness, and a transparent always-on-top pop-up window on Windows and on Linux (X11 and Wayland) | The ring is the most custom piece; its drag feedback and undo semantics are the hardest to match, and overlay windows behave differently per platform |
| **M1 Foundation** | Tokens, core components with states, app shell | Everything else depends on them |
| **M2 Device screens** | Home, Point and Scroll, Buttons and Keys, Backlighting, Easy-Switch, Settings | Highest-traffic screens |
| **M3 Ring and profiles** | Ring editor integration, profiles, plugin panel, `.lp5` Import/Export with round-trip test (Step 9) | Builds on M0 |
| **M4 Secondary screens** | Flow screens (mock engine), Smart Actions list/editor shell, Add Device, Application Settings | Lower risk, mostly static |
| **M4b Flow engine** | Real Flow networking via a `FlowEngine` interface: discovery and pairing, edge crossing of mouse/keyboard, clipboard sync, file drag-and-drop (see 3.11, extensions) | Needs M4 screens; network, input capture and security risk |
| **M5 Polish and sign-off** | Accessibility, reduced motion, visual regression, comparison with screenshots | Needs everything in place |

## Step 1. Scope and stack
- **Decision.** Web UI: TypeScript, React, CSS custom properties, Vite, Zustand (or similar) for the mock store, packaged as a desktop app with Electron or Tauri. A desktop shell is now required because the pop-up ring needs a transparent, always-on-top window (Step 6). Rationale: the original is an Electron app, so web rendering gives the closest match. A Rust GUI is possible but would need custom focus, drag and text handling.
- **Platforms.** Windows and Linux. macOS is out of scope. **Dark theme only.**
- **Font.** Outfit (SIL OFL), bundled in the app; fallbacks Figtree, Plus Jakarta Sans.
- **Devices.** Two (MX Master 3, MX Mechanical) behind a device-model interface (id, name, type, sections, controls, callouts, capabilities) so more devices can be added later; mocked data only.
- **Assets.** Device images and plugin icons from the original are reused if licensing allows, kept in a swappable `assets/` folder behind one manifest file. These are Logitech's assets: ship a placeholder set (neutral outlines and generic icons) and make the placeholders the default for any public build.
- **Latency.** Fast mocks by default. A dev flag `--simulate-latency` reproduces the original's multi-second loads and 2-5 s page transitions (section 6, 7.2 row 12) for timing comparison.
- **In scope.** Every screen in section 3 and the ring in section 4, with mocked devices, mocked profile store, mocked plugins, a real file picker for `.lp5` Import/Export (Step 9).
- **Out of scope.** HID++/device communication, firmware update, cloud backup and account, real plugin loading (`.lplug4`/`.lplug5` packages), real OS-level shortcut capture, light theme, macOS, ring slot removal (placeholder reserved, 4.9).
- **Deliverables.** Repo scaffold, README with scope, mock-data schema (device, profile, assignment, plugin, action), font files and `assets/` manifest.
- **Acceptance.** `npm run dev` shows a blank themed window using Outfit on Windows and Linux; the mock store loads two devices and two profiles; swapping `assets/` for placeholders changes images without code edits; scope document reviewed.
- **Dependencies.** None. **Effort: S.**

## Step 2. Design tokens
- **Deliverables.** `tokens.css` (and a TypeScript export) containing: colors from 2.1; type scale from 2.2; spacing/size tokens from 2.3 (named by measurement, e.g. `--size-menu-item-h: 40px`); radii (4, 3, full); shadow for label chips; a motion table (`--dur-instant: 0ms`, `--dur-page: 500ms`, `--dur-profile-switch: 500ms`; **hover and popovers are instant** per section 6); focus-ring token (1 px `--accent`, radius 4).
- **Acceptance.** Token values match section 2 within tolerance (colors within ΔE < 3 against screenshots); no raw hex values outside the token file (lint rule).
- **Dependencies.** Step 1. **Effort: S.**
- **Note.** Dark only (decided). No light tokens and no theme switch; the Color theme cards on the settings page are not built.

## Step 3. Core components
Build one Storybook (or equivalent) story per component and per state in 3.1.
- **Components.** Primary and secondary buttons, text link, left-menu item, icon button, toggle, radio, checkbox, slider (continuous and stepped), dropdown, text input and search field with ✕, category accordion, list row, card, callout chip, tooltip, badge (battery, pill, NEW, READY, NOT FOUND), dialog and modal backdrop, popover menu, banner, spinner, scrollbars.
- **Deliverables.** Components + stories + a state table per component; keyboard behavior documented. Observed defects are fixed, not copied; the full list is in 7.2 (arrow keys on sliders, visible focus everywhere, shortcut ✕ clears the assignment).
- **Acceptance.** Every state in 3.1 renders; "no visible change on hover" states remain unchanged; sliders clamp at 0 and 100 with 1% steps; stories pass a basic axe check.
- **Dependencies.** Step 2. **Effort: M-L.**

## Step 4. App shell
- **Deliverables.** Window frame with minimize and close; back-arrow navigation stack; Home with device tiles and top bar; device screen scaffold (title, left menu, badge, content area, right panel slot); router.
- **Responsive rules.** Default 1194×678 u; minimum 944×540 u; right panel narrows ≈ 396 → ≈ 314 u; ALL ACTIONS wraps to two lines at the small width; device images and callouts scale down; panels scroll.
- **Acceptance.** Resizing between the two sizes reproduces the layouts in screenshots 11 and 26; last-used section is remembered within a session and resets to Buttons/Keys after restart (3.14).
- **Dependencies.** Steps 2-3. **Effort: M.**

## Step 5. Screens (build in this order)
For each screen: deliverable = the screen with all states in section 3; acceptance = side-by-side match with the listed screenshots and every text string from section 3.

| # | Screen | Key acceptance points | Effort |
|---|---|---|---|
| 1 | Device overview (Home) | tiles, badges, CONFIGURING state, Account modal | S |
| 2 | Point and Scroll | three callouts, three panels, SmartShift → Scroll mode reveal, slider values mirrored in callouts | M |
| 3 | Buttons and Keys | callouts, outlined keys, Actions picker (Recommended, Smart Actions empty state, Other Actions list, search with RESULTS), shortcut capture, Gestures presets, Show Actions Ring help, per-app tabs and Select Applications panel with CONFIRM/DISCARD, remove-tab dialog | L |
| 4 | Action Ring | see Step 6 | L |
| 5 | Profiles | tab row, profile dropdown, ⋮ menu (Rename/Duplicate/Export/Remove), dialogs, Add New Profile screen, Application profile flow, "(1)" naming | M |
| 6 | Plugins | Installed Plugins grid, plugin actions view, Plugin settings modal | S |
| 7 | Import / Export | UI per 3.9 plus the real `.lp5` code in Step 9; failures show an error (7.2 row 1) | M |
| 8 | Flow | welcome, step 1, searching, failure, cancel (mock engine, S); plus real engine and extension screens per 3.11 (M4b) | S, then L |
| + | Keyboard screens | Backlighting panels, Easy-Switch panel, device Settings | M |
| + | Smart Actions shell, Add Device wizard, Application Settings | static layouts per 3.3, 3.10, 3.12 | M |

- **Dependencies.** Steps 3-4 (and Step 6 for screen 4). **Effort: L overall.**

## Step 6. Action Ring (start in M0)
Two separate items: **6A the in-app ring editor** (observed, specified in section 4) and **6B the pop-up ring window** (not observed; working spec in 4.9).

### 6A. Ring editor
- **Deliverables.** `RingCanvas` component with 8 slots on a 74 u radius (parameterised), slot discs 44-46 u, center node, label placement rules, filled/empty/folder variants; hover, selected and drop-target states per 4.3; drag-and-drop engine (pointer events) with ghost chip, row dimming and target highlights; reorder by dragging slots; cancel on drop outside; popover; icon-editor dialog; undo/redo stack (reverse-order undo, redo cleared by a new edit, reorder + icon edit grouped as one step); right-panel action browser (plugin list, categories, search with highlight); size S/M/L setting wired to the ring scale (the effect is **not observed**, so choose a documented factor and mark it).
- **Open and close.** Fast load by default; the 3-12 s spinner load appears only with `--simulate-latency`.
- **Slot removal.** Out of scope; reserve the ⋮ button and Delete-key handler as disabled placeholders (4.9) so the layout does not change later.
- **Acceptance.** Geometry within ±2 u of section 4.1; all states from 4.3 present; drag cancel/drop outcomes match 4.4; undo/redo sequence tests (add ×3, undo ×3, redo ×2, new edit clears redo) pass; the slot popover has the reserved placeholder area.
- **Dependencies.** Steps 2-3. **Effort: L.** **Riskiest:** drag feedback timing and undo grouping.

### 6B. Pop-up ring window (**risk**)
- **Deliverables.** A frameless, transparent, always-on-top window that opens centered on the cursor, clamped to the screen edges, and closes on Esc or an outside click. Trigger: a keyboard shortcut set in the ring settings (and the "Show Actions Ring" assignment from the mocked device screen, simulated by a button). Selection by pointer click and by keyboard (arrow keys move the highlight, Enter or Space runs the highlighted bubble). Slot count configurable (default 8). The press-and-release "flick" flow is a setting, off by default, marked unconfirmed. Draws the same profile data as the editor.
- **Why it is risky.** Transparent overlay windows, always-on-top behavior, global shortcuts and cursor position differ across Windows, X11 and Wayland (Wayland generally restricts global cursor position, global shortcuts and window placement). Decide per platform before M3: Windows full support; X11 full support; Wayland best effort, with a documented fallback (for example, open at the last known position or the screen center).
- **Unknown visuals.** Diameter, bubble size, open/close timing, edge behavior, hover and focus styling are **not observed**. Build from the **assumed** defaults in `popup-ring.spec.json` (read them at startup, do not hard-code), then replace them with measured values and flip each `status` to "measured" before finalizing.
- **Acceptance.** Spike (M0): window opens at the cursor on Windows and on one Linux X11 session with a transparent background and no frame, clamps at all four screen edges and across two monitors, and closes on Esc and outside click. Final (M3): keyboard-only selection works; Wayland behavior documented; visuals match the recorded device values.
- **Dependencies.** Step 1 (desktop shell), Step 2; 6A for data. **Effort: M-L.**

## Step 7. Accessibility and motion
- **Deliverables.** Focus rings on every interactive element (1 px accent, 4 px radius), logical tab order (back, tabs, panel header, ring slots, bottom toolbar), arrow-key support in menus, dropdowns and sliders, Esc to close panels and menus, Enter/Space activation; `prefers-reduced-motion` support (remove the ≈ 500 ms page transition and the profile switch settle); motion values from section 6 as tokens (hover and popover = 0 ms; page ≈ 500 ms; profile switch ≈ 500 ms; spinner speed to be chosen and marked unmeasured).
- **Acceptance.** Keyboard-only walkthrough reaches every control; the six unlabelled tab stops of the original are replaced by visible, named stops; axe has no serious violations; reduced-motion verified.
- **Dependencies.** Steps 3-6. **Effort: M.**

## Step 8. Verification
- **Deliverables.** Playwright visual-regression suite with baseline screenshots taken from the app at default and minimum size for each screen and state in section 3; a checklist comparing each screenshot in the `screenshots` folder side by side; keyboard-only end-to-end test (open picker, assign, clear, open ring editor, drag, undo/redo, profile menu, import/export dialogs); frame-capture timing test reusing the capture approach in section 6.
- **Acceptance.** Pixel difference under an agreed threshold (suggest ≤ 1% per screen after masking text rendering), every listed state present, timing within tolerance of section 6, no console errors.
- **Dependencies.** Steps 1-7. **Effort: M.**

## Step 9. `.lp5` profile import and export
- **Deliverables.** A package module that writes and reads `.lp5` files: a ZIP containing `ApplicationInfo.json`, `ProfileInfo.json` and `metadata/` (`LoupedeckPackage.yaml` with `type: Profile5`, `AdvancedInfo.json`, `ProfilePreview.json`) as observed in 3.9.1. The JSON layout comes from the community write-up and from a real export of your own devices; the inner shape of `layout` and `profileActions` is not yet inspected (7.1). The device type is written into the package and **checked on import**. Only `.lp5` is supported; `.lp4` and plugin packages (`.lplug4`, `.lplug5`) are out of scope. Import dialog flow per 3.9 ("Select application" step, "(1)" naming, CONFIRM / CANCEL); errors per 7.2 row 1.
- **Tests.**
  - **Round trip:** build a profile in the mock store → export → import → the profile equals the original (all slots, names, icons, device type).
  - **Fixture:** import a real export from the original app (keep a copy in the repo); the recreated store must hold the same actions and names.
  - **Reverse:** export from the recreation and open it in the original app on a device (manual check; the only way to confirm compatibility).
  - **Negative:** empty, garbage and truncated files, a ZIP missing `ProfileInfo.json`, and a package with a different device type each produce an error and create nothing; a cancelled picker produces no message.
- **Acceptance.** All tests pass; exported ZIP lists the same entry names as the observed export; a package for another device type is rejected with a clear message; no partial profile is left after a failed import.
- **Dependencies.** Steps 1 and 5 (Profiles). **Effort: M.** **Risk:** the original's JSON schema is undocumented by Logitech; compatibility with the real app is unverified until the reverse test is done.

## Effort summary

| Step | Effort |
|---|---|
| 1 Scope and stack | S |
| 2 Design tokens | S |
| 3 Core components | M-L |
| 4 App shell | M |
| 5 Screens | L |
| 6A Ring editor | L |
| 6B Pop-up ring window | M-L |
| 7 Accessibility and motion | M |
| 8 Verification | M |
| 9 `.lp5` import and export | M |

## Open questions to answer before building
**Open**
1. **Pop-up ring visuals.** Not blocking: 6B can start from the assumed defaults in `popup-ring.spec.json`. Measure on the device (protocol in 4.9, both mouse and keyboard triggers) and replace them before 6B is finalized.

**Closed (decisions, see 7.2 and Step 1)**

| # | Question | Decision |
|---|---|---|
| 1 | Font | Outfit (SIL OFL), bundled; fallbacks Figtree, Plus Jakarta Sans |
| 2 | Platform | Windows and Linux |
| 3 | Light theme | Skipped; dark only |
| 5 | Defects | Fixed; listed in 7.2 |
| 6 | Timing | Fast mocks; `--simulate-latency` flag reproduces the original |
| 7 | Slot removal | Out of scope; placeholder reserved |
| 8 | Import format | `.lp5` only, built for real (Step 9) |
| 9 | Assets | Reuse if licensing allows; swappable `assets/` folder with placeholder fallback |
| 10 | Devices | Two mocked devices behind a generalizable model |

**Things to check that are not questions but risks:** Logitech asset licensing before any public release; Wayland support for the pop-up ring; compatibility of exported `.lp5` files with the real app (reverse test in Step 9).
