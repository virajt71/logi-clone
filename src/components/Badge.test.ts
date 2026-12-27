import { expect, it } from 'vitest';
import type { ConnectedDevice } from '../../shared/devices';
import { deviceOf } from '../store/connected';
import { badgeText, batteryText } from './Badge';

const mouse: ConnectedDevice = {
  id: 'm', kind: 'mouse', name: 'MX Master 3', connection: 'unifying', online: true,
  battery: { percentage: 80, level: null, status: 'discharging' }
};

it('shows a percentage only when the device reports one', () => {
  expect(batteryText({ percentage: 80, level: 'full', status: 'discharging' })).toBe('80%');
  expect(batteryText({ percentage: null, level: 'low', status: 'discharging' })).toBe('Low');
  expect(batteryText({ percentage: 45, level: null, status: 'recharging' })).toBe('45%, charging');
  expect(batteryText({ percentage: null, level: null, status: 'charging' })).toBe('Charging');
  expect(batteryText({ percentage: null, level: null, status: 'discharging' })).toBeNull();
});

it('shows nothing read earlier for a device that cannot be reached', () => {
  expect(badgeText(mouse)).toEqual({ battery: '80%', connection: 'Unifying' });
  // Offline as a whole; "Unavailable" is only for a value that cannot be read from a connected device.
  expect(badgeText({ ...mouse, online: false })).toBeNull();
  expect(badgeText(null)).toBeNull();
  expect(badgeText({ ...mouse, battery: null })).toEqual({ battery: null, connection: 'Unifying' });
});

it('keeps each kind of device to itself, preferring one in reach', () => {
  const away = { ...mouse, id: 'old', online: false };
  const keyboard: ConnectedDevice = { ...mouse, id: 'k', kind: 'keyboard', connection: 'bolt' };
  expect(deviceOf([away, keyboard, mouse], 'mouse')).toBe(mouse);
  expect(deviceOf([away, keyboard], 'keyboard')).toBe(keyboard);
  expect(deviceOf([away], 'mouse')).toBe(away);
  expect(deviceOf([keyboard], 'mouse')).toBeNull();
});
