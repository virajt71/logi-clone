import { expect, it } from 'vitest';
import { managers, openBluetooth } from './bluetooth';

it('tries the manager of the desktop in use first', () => {
  expect(managers('KDE')[0]).toEqual(['systemsettings', 'kcm_bluetooth']);
  expect(managers('ubuntu:GNOME')[0]).toEqual(['gnome-control-center', 'bluetooth']);
  expect(managers('sway')[0]).toEqual(['blueman-manager']);
});

it('says so when there is no manager to open', async () => {
  expect(await openBluetooth('/nonexistent', 'KDE')).toContain('No Bluetooth manager');
});
