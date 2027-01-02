/**
 * Layer 1 of the macOS audit (`npm run audit:mac`): every choice the pickers offer, as the configuration the
 * helper would be sent. Writes them to AUDIT_OUT for the helper's own sweep.
 */
import fs from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONTROLS, GESTURE_ACTIONS, PRESETS } from '../../shared/catalog/buttons';
import { KEYS } from '../../shared/catalog/keyboard';
import { MAC_UNAVAILABLE, OPENERS } from '../../shared/catalog/mac';
import type { SavedAssignment, SavedSettings } from '../../shared/devices';
import { PLUGINS } from '../../shared/catalog/ring';
import { stepFor } from '../ring/run';
import { helperConfig, unavailableActions } from './config';

export interface Case {
  id: string;
  area: 'Mouse button' | 'Gesture' | 'Thumb wheel' | 'Keyboard key' | 'Scrolling and pointer' | 'Actions Ring item';
  control: string;
  option: string;
  /** How to do it by hand. */
  steps: string;
  /** The id of the control to press. */
  press?: string;
  /** What the helper is to do with it: simulate it, or nothing as the verdict is already known. */
  known?: { verdict: 'unavailable' | 'native' | 'fails' | 'manual'; detail: string };
  /** For a gesture, the movement to make: 0 left, 1 right, 2 up, 3 down, 4 a click. */
  direction?: number;
  config?: ReturnType<typeof helperConfig>;
  /** For a ring item the helper runs: its action id. */
  ring?: string;
}

const TARGETS = { app: 'com.apple.calculator', file: '/etc/hosts', folder: '/tmp', url: 'https://example.com' };
const DIRECTION = ['left', 'right', 'up', 'down', 'click'];
const unavailable = new Set(unavailableActions('darwin'));
const assignment = (action: string): SavedAssignment => ({
  action,
  ...(action === 'Keyboard shortcut' ? { shortcut: 'Shift + Super + A' } : {}),
  ...(OPENERS[action] ? { target: TARGETS[OPENERS[action]] } : {})
});

export function cases(): Case[] {
  const out: Case[] = [];
  const add = (c: Omit<Case, 'id'>, saved: SavedSettings, mapped: (config: ReturnType<typeof helperConfig>) => unknown, native = false) => {
    const config = helperConfig(saved, 'darwin');
    const known: Case['known'] = mapped(config) !== undefined ? undefined
      : native ? { verdict: 'native', detail: 'Left to the device, which does this itself.' }
        : unavailable.has(c.option.replace('Custom direction: ', '')) ? { verdict: 'unavailable', detail: MAC_UNAVAILABLE[c.option.replace('Custom direction: ', '')] ?? 'Greyed out.' }
          : { verdict: 'fails', detail: 'Offered, but nothing is sent to the helper for it.' };
    out.push({ ...c, id: String(out.length), ...(known ? { known } : { config }) });
  };

  for (const control of CONTROLS.filter((c) => c.id !== 'thumbwheel')) {
    for (const option of [...new Set([...control.recommended, ...control.other])].filter((a) => a !== 'Gestures')) {
      add({ area: 'Mouse button', control: control.name, press: control.id, option, steps: `Mouse > Buttons > ${control.name} > ${option}, then press the button.` },
        { buttons: { [control.id]: assignment(option) } }, (c) => c.mouse.buttons?.[control.id], option === control.defaultAction);
    }
  }
  // The top button reports no movement, so it cannot gesture.
  for (const control of CONTROLS.filter((c) => !['thumbwheel', 'shift'].includes(c.id))) {
    for (const [preset, names] of Object.entries(PRESETS)) {
      names.forEach((option, direction) => add(
        { area: 'Gesture', control: control.name, press: control.id, option: `${preset}: ${option} (${DIRECTION[direction]})`, direction,
          steps: `Mouse > Buttons > ${control.name} > Gestures > ${preset}, then ${direction === 4 ? 'click' : `hold and move ${DIRECTION[direction]}`}.` },
        { buttons: { [control.id]: { action: 'Gestures', preset } } }, (c) => c.mouse.buttons?.[control.id]));
    }
  }
  for (const option of GESTURE_ACTIONS) {
    const a = assignment(option);
    // The other directions hold something, so that a preset with this one alone unmapped is still sent.
    const custom = ['Copy', 'Copy', option, 'Copy', 'Copy'];
    const offered = !OPENERS[option];
    const saved = { buttons: { gesture: { action: 'Gestures', preset: 'Custom', custom, customShortcuts: [null, null, a.shortcut ?? null, null, null] } } };
    add({ area: 'Gesture', control: 'Thumb button', press: 'gesture', option: `Custom direction: ${option}`, direction: 2,
      steps: `Mouse > Buttons > Thumb button > Gestures > Custom, set up to ${option}, then hold and move up.` }, saved,
    (c) => {
      const b = c.mouse.buttons?.gesture;
      return offered && b && 'gestures' in b && b.gestures.up !== 'none' ? b : option === 'Do nothing' ? b : undefined;
    });
    // One that cannot take a target is greyed out in the direction's list.
    if (!offered) out[out.length - 1]!.known = { verdict: 'unavailable', detail: 'Assign this to a button or key itself.' };
  }
  const wheel = CONTROLS.find((c) => c.id === 'thumbwheel')!;
  for (const option of [...wheel.recommended, ...wheel.other]) {
    add({ area: 'Thumb wheel', control: wheel.name, option, steps: `Mouse > Buttons > Thumb wheel > ${option}, then turn it both ways.` },
      { buttons: { thumbwheel: assignment(option) } }, (c) => (option === 'Horizontal scroll' ? c.mouse.thumbSpeed : c.mouse.thumbwheel));
  }
  for (const key of KEYS) {
    for (const option of [...new Set([...key.recommended, ...key.other])]) {
      add({ area: 'Keyboard key', control: key.name, press: key.id, option, steps: `Keyboard > Keys > ${key.name} > ${option}, then press the key.` },
        { keys: { [key.id]: assignment(option) } }, (c) => c.keyboard.keys?.[key.id], option === key.defaultAction);
    }
  }
  const pointer: [string, NonNullable<SavedSettings['pointScroll']>][] = [
    ['Pointer speed', { pointerSpeed: 80 }], ['SmartShift off', { smartShift: false }], ['SmartShift sensitivity', { sensitivity: 30 }],
    ['Wheel mode: free spin', { scrollMode: 'Free spin' }], ['Scroll direction inverted', { scrollDirection: 'Inverted' }],
    ['Wheel speed', { wheelSpeed: 90 }], ['Acceleration', { acceleration: true }], ['Smooth scrolling off', { smoothScrolling: false }],
    ['Thumb wheel speed', { thumbSpeed: 80 }], ['Thumb wheel direction inverted', { thumbDirection: 'Inverted' }]
  ];
  for (const [option, pointScroll] of pointer) {
    add({ area: 'Scrolling and pointer', control: 'Mouse', option, steps: `Mouse > Scroll > ${option}.` }, { pointScroll }, (c) => c.mouse);
  }
  for (const option of new Set(PLUGINS.flatMap((p) => p.categories.flatMap((c) => c.actions)))) {
    const step = stepFor(option);
    const base = { id: String(out.length), area: 'Actions Ring item' as const, control: 'Actions Ring', option,
      steps: `Actions Ring > a slot > ${option}, then open the ring and pick it.` };
    if (option === 'Adapt to App On/Off') continue; // Handled by the pop-up itself; layer 3 clicks it.
    // That these can still be chosen is one fault of the editor, which layer 3 reports.
    if (!step) out.push({ ...base, known: { verdict: 'unavailable', detail: 'Needs a setting or widget the ring lacks, on any system. It can still be chosen.' } });
    else if ('own' in step) out.push({ ...base, known: { verdict: 'manual', detail: 'Opens a program, writes a file or sleeps the Mac, so it was not run.' } });
    else if (unavailable.has(option) || step.keys === 'stop') out.push({ ...base, known: { verdict: 'unavailable', detail: 'macOS has no way to do it. It can still be chosen.' } });
    else out.push({ ...base, ring: step.keys, config: helperConfig({}, 'darwin') });
  }
  return out;
}

describe('macOS audit, layer 1', () => {
  it('makes a case for everything offered', () => {
    const all = cases();
    expect(all.length).toBeGreaterThan(500);
    if (process.env.AUDIT_OUT) fs.writeFileSync(process.env.AUDIT_OUT, JSON.stringify(all));
  });
});
