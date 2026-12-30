import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { expect, it } from 'vitest';
import type { ConnectedDevice } from '../../shared/devices';
import { deviceOf } from '../store/connected';
import { BadgeView, badgeState, badgeText, batteryText, holdFor, settle, type BadgeSeen } from './Badge';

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
  expect(badgeText({ ...mouse, online: false })).toBeNull();
  expect(badgeText(null)).toBeNull();
  expect(badgeText({ ...mouse, battery: null })).toEqual({ battery: null, connection: 'Unifying' });
});

const shown = (found: ConnectedDevice | null, away?: string) => renderToStaticMarkup(createElement(BadgeView, { found, away }));

it('is offline, on another computer or connected, never unavailable', () => {
  expect(shown(null)).toContain('Offline');
  expect(shown({ ...mouse, online: false }, 'Desk')).toContain('On Desk');
  // Just back from the other computer: the battery has not been read yet.
  const arriving = shown({ ...mouse, battery: null });
  expect(arriving).not.toContain('Unavailable');
  expect(arriving).toContain('Unifying');
  expect(arriving).not.toContain('class="charge"');
  expect(shown({ ...mouse, battery: null, connection: null })).toContain('Connected');
  expect(shown({ ...mouse, connection: null })).not.toContain('Unavailable');
});

it('waits out the passing states of a switch, going straight from one computer to the other', () => {
  const seen = (found: ConnectedDevice | null, away?: string): BadgeSeen => ({ found, away, state: badgeState(found, away) });
  const there = seen({ ...mouse, online: false }, 'Desk');
  const nowhere = seen({ ...mouse, online: false });
  const arriving = seen({ ...mouse, battery: null });
  const here = seen(mouse);
  expect([there, nowhere, arriving, here].map((s) => s.state)).toEqual(['away:Desk', 'offline', 'arriving', 'here']);

  // Coming back: "Offline" and a half-read device are not shown on the way.
  expect(settle(there, nowhere, null)).toBe(there);
  expect(settle(there, arriving, null)).toBe(there);
  expect(settle(there, here, null)).toBe(here);
  // Leaving: the other computer's name is shown at once.
  expect(settle(here, there, null)).toBe(there);
  // A state that lasts is shown after the wait, and there is nothing to wait for at the start.
  expect(settle(here, nowhere, 'offline')).toBe(nowhere);
  expect(settle(null, nowhere, null)).toBe(nowhere);
  expect(holdFor('offline')).toBeGreaterThanOrEqual(1000);
  expect(holdFor('here')).toBe(0);
});

it('keeps each kind of device to itself, preferring one in reach', () => {
  const away = { ...mouse, id: 'old', online: false };
  const keyboard: ConnectedDevice = { ...mouse, id: 'k', kind: 'keyboard', connection: 'bolt' };
  expect(deviceOf([away, keyboard, mouse], 'mouse')).toBe(mouse);
  expect(deviceOf([away, keyboard], 'keyboard')).toBe(keyboard);
  expect(deviceOf([away], 'mouse')).toBe(away);
  expect(deviceOf([keyboard], 'mouse')).toBeNull();
});
