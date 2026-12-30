import { expect, it } from 'vitest';
import { renameSaved } from './linuxNames';
import { migratePointScroll, DEFAULTS } from './pointScroll';

it('renames saved Windows labels anywhere in the data', () => {
  expect(renameSaved({ slots: ['Lock Workstation', null], a: { action: 'This PC', preset: 'Windows management' } }))
    .toEqual({ slots: ['Lock Screen', null], a: { action: 'Home folder', preset: 'Window management' } });
});

it('renames the ring action that opened the app under its old name', () => {
  expect(renameSaved({ slots: ['Logi Clone', 'Logi Options+'] })).toEqual({ slots: ['Tactile', 'Tactile'] });
});

it('keeps old point and scroll values as the global profile', () => {
  const old = { ...DEFAULTS, pointerSpeed: 72 };
  expect(migratePointScroll(old, 0)).toEqual({ apps: [], profiles: { global: old } });
});
