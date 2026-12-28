import { afterEach, expect, it, vi } from 'vitest';
import type { ConnectedDevice } from '../../shared/devices';
import { update as setBacklight, useBacklight } from './backlight';
import { keyboardKeys, mouseButtons } from './buttons';
import { update, useDeviceSettings } from './deviceSettings';
import { settingsOf, update as setPointScroll, usePointScroll } from './pointScroll';
import { GLOBAL } from './profiles';
import { restoreDefaults } from './reset';
import { useRing } from './ring';
import { ensureRings } from './ringLinks';

const backlight = {
  on: false, auto: false, level: 7, levels: 8, duration: 60, batterySaving: false, effect: 6, effects: [0, 1, 2, 3, 4, 5, 6],
  autoSupported: true, manualSupported: true, batterySavingSupported: true
};
const mouse: ConnectedDevice = { id: 'm', kind: 'mouse', name: 'MX Master 3', connection: 'unifying', online: true, battery: null };
const keyboard: ConnectedDevice = {
  id: 'k', kind: 'keyboard', name: 'MX Mechanical', connection: 'bolt', online: true, battery: null,
  keyboard: { serial: null, hosts: null, remappable: [], disableable: ['caps-lock'], disabled: ['caps-lock'], standardFKeys: true, osLayout: false, backlight }
};

function customise() {
  mouseButtons.addApps(['Brave']);
  mouseButtons.assign(GLOBAL, 'back', { action: 'Show Actions Ring' });
  setPointScroll(GLOBAL, { pointerSpeed: 90 });
  keyboardKeys.assign(GLOBAL, 'f9', { action: 'Copy' });
  setBacklight({ pattern: 'Waves' });
  update({ swapButtons: true, disabledKeys: ['Caps lock'] });
  ensureRings();
}

afterEach(() => vi.unstubAllGlobals());

it('resets the mouse alone, and keeps the ring its button opened', async () => {
  customise();
  const rings = useRing.getState().profiles;
  const resetMouse = vi.fn(async () => null);
  vi.stubGlobal('window', { deviceBridge: { resetMouse } });
  expect(await restoreDefaults('mouse', mouse)).toEqual([]);
  expect(resetMouse).toHaveBeenCalledWith('m');
  expect(mouseButtons.use.getState()).toMatchObject({ apps: [], profiles: {} });
  expect(settingsOf(usePointScroll.getState(), GLOBAL).pointerSpeed).toBe(50);
  expect(useDeviceSettings.getState()).toMatchObject({ swapButtons: false, disabledKeys: ['Caps lock'] });
  expect(keyboardKeys.use.getState().profiles[GLOBAL]?.f9?.action).toBe('Copy');
  expect(useBacklight.getState().pattern).toBe('Waves');
  expect(useRing.getState().profiles).toEqual(rings);
});

it('resets the keyboard alone and writes its defaults to it', async () => {
  customise();
  const bridge = { setBacklight: vi.fn(async () => null), setDisabledKeys: vi.fn(async () => null), setKeyboardOption: vi.fn(async () => null) };
  vi.stubGlobal('window', { deviceBridge: bridge });
  expect(await restoreDefaults('keyboard', keyboard)).toEqual([]);
  expect(bridge.setBacklight).toHaveBeenCalledWith({ on: true, effect: 0, duration: 30, batterySaving: true, auto: true });
  expect(bridge.setDisabledKeys).toHaveBeenCalledWith([]);
  expect(useDeviceSettings.getState()).toMatchObject({ swapButtons: true, disabledKeys: [] });
  expect(bridge.setKeyboardOption).toHaveBeenCalledWith({ standardFKeys: false, osLayout: true });
  expect(keyboardKeys.use.getState().profiles).toEqual({});
  expect(mouseButtons.use.getState().apps).toEqual(['Brave']);
  expect(settingsOf(usePointScroll.getState(), GLOBAL).pointerSpeed).toBe(90);
});

it('says what failed, keeps what the keyboard still has, and takes one request at a time', async () => {
  customise();
  let answer: (error: string | null) => void = () => {};
  const bridge = {
    setBacklight: vi.fn(() => new Promise<string | null>((r) => { answer = r; })),
    setDisabledKeys: vi.fn(async () => 'The keyboard refused to enable those keys'),
    setKeyboardOption: vi.fn(async () => null)
  };
  vi.stubGlobal('window', { deviceBridge: bridge });
  const first = restoreDefaults('keyboard', keyboard);
  expect(await restoreDefaults('keyboard', keyboard)).toEqual(['A reset is already running']);
  answer(null);
  expect(await first).toEqual(['Disabled keys: The keyboard refused to enable those keys']);
  expect(bridge.setBacklight).toHaveBeenCalledTimes(1);
  expect(useDeviceSettings.getState().disabledKeys).toEqual(['Caps lock']);
  expect(await restoreDefaults('mouse', { ...mouse, online: false })).toEqual(['The mouse is not connected']);
});
