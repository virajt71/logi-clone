import { beforeEach, describe, expect, it } from 'vitest';
import { CONTROLS } from '../../shared/catalog/buttons';
import { KEYS } from '../../shared/catalog/keyboard';
import { useAppearance } from './appearance';
import { PARTS, readBackup, restoreBackup, writeBackup } from './backup';
import { DEFAULTS as BACKLIGHT, useBacklight } from './backlight';
import { INITIAL, keyboardKeys, mouseButtons } from './buttons';
import { usePointScroll, INITIAL as NO_POINTER } from './pointScroll';
import { GLOBAL } from './profiles';
import { INITIAL as NO_RING, useRing } from './ring';

const reset = () => {
  mouseButtons.use.setState(INITIAL);
  keyboardKeys.use.setState(INITIAL);
  usePointScroll.setState(NO_POINTER);
  useRing.setState(NO_RING);
  useBacklight.setState(BACKLIGHT);
  useAppearance.setState({ theme: 'graphite', mine: [], view: 'cards', draft: null });
};
const saved = (options = {}) => JSON.parse(writeBackup(options, new Date(0)));

beforeEach(reset);

describe('backup', () => {
  it('lists every button, key and ring slot with what it does', () => {
    keyboardKeys.assign(GLOBAL, 'f5', { action: 'Keyboard shortcut', shortcut: 'Ctrl + Shift + A' });
    const file = saved();
    expect(Object.keys(file.mouse.buttons.allApplications)).toEqual(CONTROLS.map((c) => c.id));
    expect(Object.keys(file.keyboard.keys.allApplications)).toEqual(KEYS.map((k) => k.id));
    expect(file.keyboard.keys.allApplications.f5).toEqual({ name: 'F5', action: 'Keyboard shortcut', shortcut: 'Ctrl + Shift + A', set: true });
    expect(file.keyboard.keys.allApplications.f1).toEqual({ name: 'F1', action: 'Brightness down' });
    expect(file.mouse.buttons.allApplications.gesture.gestures).toEqual({ left: 'Desktop left', right: 'Desktop right', up: 'Start menu', down: 'Show/hide desktop', click: 'Task view' });
    expect(file.actionsRing.rings[0].slots.top).toBe('Play/Pause');
    expect(file.keyboard).not.toHaveProperty('standardFKeys');
    expect(saved({ standardFKeys: true, osLayout: false }).keyboard).toMatchObject({ standardFKeys: true, osLayout: false });
  });

  it('keeps what a button opens', () => {
    mouseButtons.assign(GLOBAL, 'back', { action: 'Open web page', target: 'https://x.test' });
    const text = writeBackup({}, new Date(0));
    reset();
    restoreBackup(readBackup(text), PARTS);
    expect(mouseButtons.assignmentOf(mouseButtons.use.getState(), GLOBAL, 'back')).toEqual({ action: 'Open web page', target: 'https://x.test' });
  });

  it('puts everything back, storing only what had been chosen', () => {
    mouseButtons.addApps(['Brave']);
    mouseButtons.assign('Brave', 'back', { action: 'Copy' });
    mouseButtons.assign(GLOBAL, 'thumbwheel', { action: 'Zoom in/out' });
    usePointScroll.setState({ apps: [], profiles: { [GLOBAL]: { pointerSpeed: 70 } } });
    useRing.setState((s) => ({ profiles: [...s.profiles, { id: 'r2', name: 'Code ring', app: 'Code', slots: ['Copy', null, null, null, null, null, null, 'Paste'] }], active: { '': 'default', Code: 'r2' }, size: 'Large' }));
    useBacklight.setState({ duration: 12, level: 6, auto: false });
    useAppearance.setState({ theme: 'mist', view: 'list' });
    const text = writeBackup({}, new Date(0));
    const before = { mouse: mouseButtons.use.getState(), pointer: usePointScroll.getState(), ring: useRing.getState(), light: useBacklight.getState() };
    reset();
    restoreBackup(readBackup(text), PARTS);
    expect(mouseButtons.use.getState()).toEqual(before.mouse);
    expect(keyboardKeys.use.getState().profiles).toEqual({});
    expect(usePointScroll.getState()).toEqual(before.pointer);
    expect(useRing.getState()).toEqual(before.ring);
    expect(useBacklight.getState()).toEqual(before.light);
    expect(useAppearance.getState()).toMatchObject({ theme: 'mist', view: 'list' });
  });

  it('keeps the keys of a custom gesture', () => {
    const gesture = { action: 'Gestures', preset: 'Custom', custom: ['Keyboard shortcut', 'Do nothing', 'Do nothing', 'Do nothing', 'Copy'], customShortcuts: ['Ctrl + T', null, null, null, null] };
    mouseButtons.assign(GLOBAL, 'gesture', gesture);
    const text = writeBackup({}, new Date(0));
    reset();
    restoreBackup(readBackup(text), ['mouse']);
    expect(mouseButtons.assignmentOf(mouseButtons.use.getState(), GLOBAL, 'gesture')).toEqual(gesture);
  });

  it('replaces only the parts chosen', () => {
    mouseButtons.assign(GLOBAL, 'back', { action: 'Copy' });
    keyboardKeys.assign(GLOBAL, 'f1', { action: 'Calculator' });
    const text = writeBackup({}, new Date(0));
    reset();
    restoreBackup(readBackup(text), ['keyboard']);
    expect(keyboardKeys.assignmentOf(keyboardKeys.use.getState(), GLOBAL, 'f1').action).toBe('Calculator');
    expect(mouseButtons.use.getState().profiles).toEqual({});
  });

  it('takes an edit made by hand, and leaves out what it does not know', () => {
    const file = saved();
    file.mouse.buttons.allApplications.back.action = 'Paste';
    file.mouse.buttons.allApplications.forward.action = 'Format the disk';
    file.mouse.buttons.allApplications.gesture.gestures.click = 'Copy';
    file.mouse.buttons.allApplications.nose = { action: 'Copy' };
    file.mouse.pointAndScroll.allApplications.pointerSpeed = 900;
    const { mouse } = readBackup(JSON.stringify(file));
    expect(Object.keys(mouse!.buttons.profiles[GLOBAL]!)).toEqual(['back', 'gesture']);
    expect(mouse!.buttons.profiles[GLOBAL]!.gesture).toMatchObject({ preset: 'Custom', custom: ['Desktop left', 'Desktop right', 'Start menu', 'Show/hide desktop', 'Copy'] });
    expect(mouse!.pointer.profiles[GLOBAL]).toEqual({ pointerSpeed: 100 });
  });

  it('still reads a file of the first form', () => {
    const store = (state: object, version = 1) => JSON.stringify({ state, version });
    const old = JSON.stringify({ app: 'tactile', version: 1, stores: { buttons: store({ apps: [], profiles: { [GLOBAL]: { back: { action: 'Lock Workstation' }, forward: { action: 'Paste' } } } }, 0) } });
    const backup = readBackup(old);
    expect(Object.keys(backup)).toEqual(['mouse']);
    expect(backup.mouse!.buttons.profiles[GLOBAL]).toEqual({ forward: { action: 'Paste' } });
  });

  it('still reads a backup saved under the old name', () => {
    const old = JSON.stringify({ app: 'logi-clone', version: 1, stores: { buttons: JSON.stringify({ state: { apps: [], profiles: { [GLOBAL]: { forward: { action: 'Paste' } } } }, version: 1 }) } });
    expect(Object.keys(readBackup(old))).toEqual(['mouse']);
  });

  it('refuses a file that is not one', () => {
    expect(() => readBackup('{}')).toThrow();
    expect(() => readBackup('nonsense')).toThrow();
    expect(() => readBackup(JSON.stringify({ app: 'tactile', version: 9, mouse: {} }))).toThrow();
    expect(() => readBackup(JSON.stringify({ app: 'tactile', version: 1, stores: { buttons: '5' } }))).toThrow();
  });
});
