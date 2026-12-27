import { expect, it } from 'vitest';
import { KEYS } from '../../shared/catalog/keyboard';
import { LAYOUT } from './Keyboard';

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
