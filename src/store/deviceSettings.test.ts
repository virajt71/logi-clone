import { expect, it } from 'vitest';
import { update as updateBacklight, useBacklight } from './backlight';
import { GLOBAL, keyboardKeys, mouseButtons } from './buttons';
import { resetDevice, update, useDeviceSettings } from './deviceSettings';

it('resets one device and leaves the other alone', () => {
  update({ swapButtons: true, disabledKeys: ['Insert'], autoBackup: { mouse: false, keyboard: false } });
  mouseButtons.assign(GLOBAL, 'back', { action: 'Copy' });
  keyboardKeys.assign(GLOBAL, 'f1', { action: 'Copy' });
  updateBacklight({ pattern: 'Waves' });

  resetDevice('keyboard');

  expect(useDeviceSettings.getState()).toMatchObject({ swapButtons: true, disabledKeys: [], autoBackup: { mouse: false, keyboard: true } });
  expect(keyboardKeys.use.getState().profiles).toEqual({});
  expect(useBacklight.getState().pattern).toBe('Static');
  expect(mouseButtons.use.getState().profiles[GLOBAL]?.back?.action).toBe('Copy');
});
