/** Every action and shortcut the app can save must become something the helper understands. */
import { spotlightSupported } from '../spotlight/support';
import { readFileSync } from 'node:fs';
import { describe, expect, it, afterAll, vi } from 'vitest';
import { CONTROLS, PRESETS } from '../../shared/catalog/buttons';
import { GESTURE_ACTIONS } from '../../shared/catalog/gestures';
import { KEYS } from '../../shared/catalog/keyboard';
import { shortcutFrom } from '../../src/store/buttons';
import { helperConfig } from './config';

// These are about the mapping Linux and Windows share; macOS differs and has tests of its own.
// Pinned before the imports, as the table of actions is made when the module loads.
const here = vi.hoisted(() => {
  const was = process.platform;
  Object.defineProperty(process, 'platform', { value: 'linux' });
  return was;
});
afterAll(() => { Object.defineProperty(process, 'platform', { value: here }); });

const rust = readFileSync('native/hidpp-helper/src/actions.rs', 'utf8');
const known = (id: string): boolean => {
  if (!id.startsWith('custom:')) return rust.includes(`"${id}"`);
  return id.slice(7).split('+').every((k) => (k.length === 1 && /[a-z0-9]/.test(k)) || /^f([1-9]|1[0-2])$/.test(k) || rust.includes(`"${k.replace('\\', '\\\\')}"`));
};
const ids = (value: unknown): string[] =>
  typeof value === 'string' ? [value] : value && typeof value === 'object' ? Object.values(value).flatMap(ids) : [];

/** No Linux equivalent yet: the control is left as it is. */
const UNSUPPORTED = [
  ...(spotlightSupported() ? [] : ['Spotlight Effects']), 'Notifications', 'Add desktop', 'Change pointer speed', 'Close desktop', 'Dictation', 'Input language',
  'Open application', 'Open file', 'Open folder', 'Open web page', 'Set screen brightness'
];

describe('everything the app can save', () => {
  it('maps every action, except the listed ones', () => {
    const names = [...new Set([...CONTROLS.filter((c) => c.id !== 'thumbwheel').flatMap((c) => [...c.recommended, ...c.other]), ...GESTURE_ACTIONS])]
      .filter((n) => n !== 'Gestures' && n !== 'Keyboard shortcut');
    // "gesture" has no native action, so every assignment to it has to be mapped.
    const unmapped = names.filter((action) => !helperConfig({ buttons: { gesture: { action } } }).mouse.buttons);
    expect(unmapped.sort()).toEqual([...UNSUPPORTED].sort());
    for (const action of names) ids(helperConfig({ buttons: { gesture: { action } } }).mouse).forEach((id) => expect(known(id), id).toBe(true));
  });

  it('maps every gesture preset and thumb wheel choice', () => {
    for (const preset of Object.keys(PRESETS)) {
      const { buttons } = helperConfig({ buttons: { gesture: { action: 'Gestures', preset } } }).mouse;
      expect(buttons, preset).toBeDefined();
      ids(buttons).forEach((id) => expect(known(id), `${preset}: ${id}`).toBe(true));
    }
    const wheel = CONTROLS.find((c) => c.id === 'thumbwheel')!;
    for (const action of [...wheel.recommended, ...wheel.other]) {
      const { thumbwheel } = helperConfig({ buttons: { thumbwheel: { action, shortcut: 'Ctrl + Z' } } }).mouse;
      if (action !== 'Horizontal scroll') expect(thumbwheel, action).toBeDefined();
      ids(thumbwheel).forEach((id) => expect(known(id), id).toBe(true));
    }
  });

  it('offers no keyboard action that would do nothing', () => {
    for (const { id, defaultAction, recommended, other } of KEYS) {
      for (const action of [...recommended, ...other].filter((a) => a !== defaultAction)) {
        const { keys } = helperConfig({ keys: { [id]: { action, shortcut: 'Ctrl + Z' } } }).keyboard;
        expect(keys?.[id], `${id}: ${action}`).toBeDefined();
        expect(known(keys![id]!), keys![id]).toBe(true);
      }
    }
  });

  it('understands recorded shortcuts, shifted symbols included', () => {
    const plain = ['a', 'Z', '7', 'F5', ' ', 'Enter', 'Escape', 'Tab', 'Backspace', 'Delete', 'Insert', 'Home', 'End', 'PageUp', 'PageDown',
      'ArrowLeft', 'ArrowUp', 'PrintScreen', '-', '=', '[', ']', ';', "'", '`', '\\', ',', '.', '/'];
    const shifted = [...'!@#$%^&*()_+{}:"~|<>?'];
    const failed = [...plain, ...shifted].filter((key) => {
      const shortcut = shortcutFrom({ key, ctrlKey: true, altKey: false, shiftKey: shifted.includes(key), metaKey: false })!;
      const id = ids(helperConfig({ buttons: { gesture: { action: 'Keyboard shortcut', shortcut } } }).mouse)[0];
      return !id || !known(id);
    });
    expect(failed).toEqual([]);
  });
});
