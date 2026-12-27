import { expect, it, vi } from 'vitest';
import { useBacklight } from './backlight';
import { useDeviceSettings } from './deviceSettings';
import { removeDevice } from './connected';
import { changeBacklight, changeDisabledKeys, fromDevice, receive, toDevice, useKeyboardDevice } from './keyboardDevice';

const backlight = {
  on: true, auto: true, level: 2, levels: 8, duration: 30, batterySaving: true, effect: 1, effects: [0, 1, 2, 3, 4, 5, 6],
  autoSupported: true, manualSupported: true, batterySavingSupported: true
};

it('translates between the keyboard and the screen', () => {
  expect(fromDevice(backlight)).toEqual({ on: true, auto: true, level: 2, duration: 5, batterySaving: true, pattern: 'None' });
  expect(fromDevice({ ...backlight, effect: 6, duration: 7200 })).toMatchObject({ pattern: 'Waves', duration: 40 });
  expect(toDevice({ pattern: 'Breathing', duration: 11 })).toEqual({ effect: 2, duration: 60 });
  expect(toDevice({ on: false })).toEqual({ on: false });
});

it('follows what the keyboard reports, and forgets it when the keyboard goes', () => {
  const keyboard = { serial: null, hosts: null, remappable: ['f1'], disableable: [], disabled: null, backlight: { ...backlight, effect: 4 } };
  receive([{ id: 'kb', connection: 'bolt', online: true, name: 'MX Mechanical', kind: 'keyboard', battery: null, keyboard }]);
  expect(useKeyboardDevice.getState().keyboard).toEqual(keyboard);
  expect(useBacklight.getState().pattern).toBe('Reaction');
  receive([]);
  expect(useKeyboardDevice.getState().keyboard).toBeNull();
});

it('shows what the keyboard has, and why, when a change does not take', async () => {
  vi.useFakeTimers();
  const keyboard = { serial: null, hosts: null, remappable: [], disableable: [], disabled: null, backlight: { ...backlight, effect: 5 } };
  receive([{ id: 'kb', connection: 'bolt', online: true, name: 'MX Mechanical', kind: 'keyboard', battery: null, keyboard }]);
  vi.stubGlobal('window', { deviceBridge: { setBacklight: async () => 'The keyboard did not change its backlight effect' } });
  changeBacklight({ pattern: 'Static' });
  expect(useBacklight.getState().pattern).toBe('Static');
  await vi.advanceTimersByTimeAsync(200);
  expect(useBacklight.getState().pattern).toBe('Random');
  expect(useKeyboardDevice.getState().error).toContain('effect');
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

it('saves disabled keys only once the keyboard has them, and lets the last request win', async () => {
  const answers: ((error: string | null) => void)[] = [];
  vi.stubGlobal('window', { deviceBridge: { setDisabledKeys: () => new Promise((r) => answers.push(r)) } });
  useDeviceSettings.setState({ disabledKeys: [] });
  const first = changeDisabledKeys(['Insert']);
  const second = changeDisabledKeys(['Insert', 'Caps lock']);
  answers[0]!(null);
  await first;
  expect(useKeyboardDevice.getState().wantedKeys).toEqual(['Insert', 'Caps lock']);
  expect(useDeviceSettings.getState().disabledKeys).toEqual([]);
  answers[1]!('The keyboard did not answer');
  await second;
  expect(useKeyboardDevice.getState()).toMatchObject({ wantedKeys: null, keysError: 'The keyboard did not answer' });
  expect(useDeviceSettings.getState().disabledKeys).toEqual([]);
  vi.unstubAllGlobals();
});

it('takes a keyboard off the home screen only once it is removed, until it is found again', async () => {
  let answer: string | null = 'The receiver refused to unpair it';
  vi.stubGlobal('window', { deviceBridge: { remove: async () => answer } });
  expect(await removeDevice('keyboard', 'kb')).toBe(answer);
  expect(useDeviceSettings.getState().removed).toEqual([]);
  answer = null;
  expect(await removeDevice('keyboard', 'kb')).toBeNull();
  expect(useDeviceSettings.getState().removed).toEqual(['keyboard']);
  receive([{ id: 'm', connection: 'unifying', online: true, name: 'MX Master 3', kind: 'mouse', battery: null }]);
  expect(useDeviceSettings.getState().removed).toEqual(['keyboard']);
  receive([{ id: 'kb', connection: 'bolt', online: true, name: 'MX Mechanical', kind: 'keyboard', battery: null, keyboard: null }]);
  expect(useDeviceSettings.getState().removed).toEqual([]);
  vi.unstubAllGlobals();
});

it('takes only the removed mouse off the home screen', async () => {
  const asked: string[] = [];
  vi.stubGlobal('window', { deviceBridge: { remove: async (id: string) => { asked.push(id); return null; } } });
  expect(await removeDevice('mouse', 'm')).toBeNull();
  expect(asked).toEqual(['m']);
  expect(useDeviceSettings.getState().removed).toEqual(['mouse']);
  useDeviceSettings.setState({ removed: [] });
  vi.unstubAllGlobals();
});
