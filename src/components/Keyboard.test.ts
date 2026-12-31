import { expect, it } from 'vitest';
import { KEYS } from '../../shared/catalog/keyboard';
import { altsOf, legendsOf } from '../store/keyboardLayout';
import { LAYOUT, layoutKeys } from './Keyboard';

it('draws every programmable key exactly once', () => {
  const ids = LAYOUT.flatMap((k) => (k.id ? [k.id] : []));
  expect(new Set(ids).size).toBe(ids.length);
  for (const key of KEYS) expect(ids).toContain(key.id);
});

it('keeps every key on the board and off its neighbours', () => {
  for (const a of LAYOUT) {
    expect(a.x + a.w).toBeLessThanOrEqual(22.6);
    const overlaps = LAYOUT.filter((b) => b !== a && a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01 && a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01);
    expect(overlaps).toEqual([]);
  }
});

it('keeps the taller shape free of overlaps, with its extra key', () => {
  const iso = layoutKeys(null, true);
  expect(iso).toHaveLength(LAYOUT.length + 1);
  for (const a of iso) {
    expect(iso.filter((b) => b !== a && a.x < b.x + b.w - 0.01 && b.x < a.x + a.w - 0.01 && a.y < b.y + b.h - 0.01 && b.y < a.y + a.h - 0.01)).toEqual([]);
  }
});

const printed = (id: string, iso = false) => layoutKeys(legendsOf(id), iso, altsOf(id)).filter((k) => k.printed);
const keyAt = (id: string, x: number, y: number) => layoutKeys(legendsOf(id), false, altsOf(id)).find((k) => k.x === x && k.y === y)!;

it('prints what AltGr adds, and names the key for it, only where there is something', () => {
  expect(printed('us').filter((k) => k.alt)).toEqual([]);
  expect(layoutKeys(null, false).some((k) => k.legend === 'alt gr')).toBe(false);
  expect(keyAt('de', 1.5, 2)).toMatchObject({ legend: 'Q', alt: '@' });
  expect(layoutKeys(legendsOf('de'), true, altsOf('de')).filter((k) => k.legend === 'alt gr')).toHaveLength(1);
});

it('prints Latin and native letters together on other scripts', () => {
  expect(keyAt('ru', 1.5, 2)).toMatchObject({ legend: 'Q', native: 'Й' });
  expect(keyAt('ru', 1, 1)).toMatchObject({ legend: '1 !' });
  expect(keyAt('ru', 1, 1).native).toBeUndefined();
  for (const id of ['gr', 'il', 'ara', 'ir', 'in', 'th']) expect(printed(id).some((k) => k.native), id).toBe(true);
});

it('leaves Latin layouts as they are', () => {
  for (const id of ['us', 'de', 'fr', 'cz', 'pl', 'tr', 'us(dvorak)', 'us(colemak)']) expect(printed(id, true).filter((k) => k.native), id).toEqual([]);
});

it('prints a Latin letter once on a board whose Shift gives it', () => {
  const keys = layoutKeys(legendsOf('il'), true);
  for (const key of keys) if (key.native) expect(key.native.split(' ')).not.toContain(key.legend);
});
