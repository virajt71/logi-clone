import { beforeEach, describe, expect, it } from 'vitest';
import { calloutLines, gestureActions, GLOBAL, INITIAL, keyboardKeys, mouseButtons, shortcutFrom, shortcutLabel } from './buttons';

const { use: useButtons, addApps, assign, assignmentOf, removeApp } = mouseButtons;
const state = () => useButtons.getState();
const lines = (id: Parameters<typeof assignmentOf>[2], profile = GLOBAL) => calloutLines(assignmentOf(state(), profile, id));

describe('mouse buttons', () => {
  beforeEach(() => useButtons.setState(INITIAL));

  it('starts with the observed defaults', () => {
    expect(lines('forward')).toEqual(['Forward']);
    expect(lines('gesture')).toEqual(['Gestures', 'Virtual desktops']);
    expect(lines('thumbwheel')).toEqual(['Zoom in/out']);
  });

  it('keeps each application profile separate and drops it on removal', () => {
    addApps(['Zoom']);
    assign('Zoom', 'forward', { action: 'Paste' });
    expect(lines('forward', 'Zoom')).toEqual(['Paste']);
    expect(lines('forward')).toEqual(['Forward']);
    removeApp('Zoom');
    expect(state().apps).toEqual([]);
    expect(lines('forward', 'Zoom')).toEqual(['Forward']);
  });

  it('shows gesture presets and custom actions', () => {
    assign(GLOBAL, 'gesture', { preset: 'Media controls' });
    expect(gestureActions(assignmentOf(state(), GLOBAL, 'gesture'))[4]).toBe('Play/Pause');
    assign(GLOBAL, 'gesture', { preset: 'Custom' });
    expect(gestureActions(assignmentOf(state(), GLOBAL, 'gesture'))).toEqual(Array(5).fill('Do nothing'));
  });

  it('keeps keyboard keys and their application list apart from the mouse', () => {
    keyboardKeys.addApps(['Zoom']);
    keyboardKeys.assign(GLOBAL, 'f1', { action: 'Back' });
    expect(state().apps).toEqual([]);
  });

  it('records shortcuts and clears the assignment with the field', () => {
    const key = { ctrlKey: true, altKey: false, shiftKey: true, metaKey: false };
    expect(shortcutFrom({ ...key, key: 'Shift' })).toBeNull();
    expect(shortcutFrom({ ...key, key: 'a' })).toBe('Ctrl + Shift + A');
    // Option on macOS turns a letter into a symbol; the key it is on is what is meant.
    const option = { ctrlKey: false, altKey: true, shiftKey: false, metaKey: false };
    expect(shortcutFrom({ ...option, key: 'ç', code: 'KeyC' }, true)).toBe('Alt + C');
    expect(shortcutFrom({ ...option, key: '¡', code: 'Digit1' }, true)).toBe('Alt + 1');
    expect(shortcutFrom({ ...option, key: 'ç', code: 'KeyC' }, false)).toBe('Alt + Ç');
    assign(GLOBAL, 'back', { action: 'Keyboard shortcut', shortcut: 'A' });
    assign(GLOBAL, 'back', { shortcut: '' });
    expect(lines('back')).toEqual(['Keyboard shortcut', 'None']);
  });
});

it('names the keys of a shortcut as a Mac does', () => {
  expect(shortcutLabel('Ctrl + Alt + Shift + Super + A', true)).toBe('Control + Option + Shift + Command + A');
  expect(shortcutLabel('Super + A', false)).toBe('Super + A');
  expect(shortcutLabel('', true)).toBe('');
});
