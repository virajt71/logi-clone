---
title: "Interface text is translated by looking up the English sentence, so saved names stay English"
author: Soulr27
date: 2026-12-28
branch: feature/flow
cost: { minutes: 49, tokens: 593627 }
id: l-6e786df1
scope: repo
status: active
src: agent
touches:
  - src/components/Badge.tsx
  - src/components/ErrorBoundary.tsx
  - src/components/WindowControls.tsx
  - src/components/controls.tsx
  - src/components/settings.tsx
  - src/i18n/index.test.ts
  - src/i18n/index.ts
  - src/i18n/lang/en.txt
  - src/main.tsx
  - src/profilePackage.ts
---

## Decided
The English text stays in the code and is what gets saved and compared; it is translated only where it is shown. Each language is a numbered list matching the English one, and a language appears in the picker only once its file exists.
In the code: src/i18n/index.ts, src/i18n/lang/*.txt, t().
The user asked for much less text and warnings. Choices are made in one pop-up beside the button, key or ring slot and apply at once with an Undo notice. A dialog is kept only for what cannot be undone (reset, remove device, forget a computer): a title, at most one short line, two buttons.
The layout picker lives only in the settings pop-up of the main screen. Soulr27 said they did not want it on the keyboard page. It changes the printed keys in the drawing, never what the keyboard types, which the OS decides.
Layout names and legends are generated once from the Linux XKB data and committed, so Windows uses the same data without libxkbcommon.
A backup holds what the app stores itself. Flow pairing and settings stored on the keyboard are left out on purpose.
In the code: scripts/gen-layouts.py writes src/data/layouts.json; BACKED_UP in src/store/backup.ts lists the stores.
The cards name the computer Flow sent a device to, because plain Offline was read as a fault: a report that the keyboard showed Offline while in use turned out to be Flow having moved it along with the mouse.
In the code: the away map in electron/flow-engine/network.ts, shown by src/components/Badge.tsx.
The user wanted more themes and their own colour pickers, with nothing very bright. A theme stores only background, cards and accent; text and the other colours are worked out, because hand-picked text colours could become unreadable. The pickers are limited to dark or soft light backgrounds, otherwise a middle grey reads badly with either text colour.
In the code: colours() in src/store/theme.ts; Graphite keeps the values in tokens.css.

## Watch out
Action, section and ring names double as identifiers, so never pass them through t() before storing or comparing. Messages built in the main process (tray menu, Flow and helper errors) are still English.
A new on-screen string needs a new numbered line at the end of en.txt, then the same number in the other files; inserting in the middle shifts every translation.
Do not add explanatory paragraphs, warning boxes or success dialogs back; say it in a short notice or not at all.
In the code: src/components/{Popover,Toast,Confirm}.tsx, src/screens/device/ActionPicker.tsx.

Remapping a mouse button or keyboard key shows no notice at all, by the user's request; the reset arrow in its pop-up is the way back.
A new persisted store is not backed up until it is added to that list.
Only a return from offline clears the mark, because just after a switch the device still reads as online until its link drops.
A switch made by hand with the Easy-Switch key still shows Offline, because the app is not told where it went.
The translation test fails once a language has under 90% of the English lines. After this work there is room for only one more untranslated label, so translate before adding more, otherwise the package build fails in its check step.
