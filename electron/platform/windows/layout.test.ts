import { describe, expect, it } from 'vitest';
import layouts from '../../../src/data/layouts.json';
import { layoutOf, XKB_BY_KLID } from './layout';

const reg = (...values: [string, string][]) => `\r\nHKEY_CURRENT_USER\\Keyboard Layout\\Preload\r\n${values.map(([n, v]) => `    ${n}    REG_SZ    ${v}\r\n`).join('')}`;

describe('the computer\'s layout on Windows', () => {
  it('takes the first layout loaded, through its substitute', () => {
    expect(layoutOf(reg(['1', '00000407'], ['2', '00000409']), '')).toBe('de');
    expect(layoutOf(reg(['1', '00000409']), reg(['00000409', '00020409']))).toBe('us(intl)');
    expect(layoutOf(reg(['1', '00010408']), '')).toBe('gr');
    expect(layoutOf(reg(['1', 'A0000409']), '')).toBeNull();
    expect(layoutOf('', '')).toBeNull();
  });

  it('maps only to layouts that can be drawn', () => {
    const known = new Set((layouts as unknown as [string][]).map(([id]) => id));
    expect(Object.values(XKB_BY_KLID).filter((id) => !known.has(id))).toEqual([]);
  });
});
