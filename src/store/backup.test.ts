import { describe, expect, it } from 'vitest';
import { readBackup, restoreBackup, writeBackup } from './backup';

const storage = (items: Record<string, string>) => {
  const map = new Map(Object.entries(items));
  return {
    map,
    getItem: (k: string) => map.get(k) ?? null,
    setItem: (k: string, v: string) => void map.set(k, v),
    removeItem: (k: string) => void map.delete(k)
  };
};
const saved = (state: object) => JSON.stringify({ state, version: 1 });

describe('backup', () => {
  it('puts back what was saved, and nothing else', () => {
    const from = storage({ buttons: saved({ apps: ['Brave'] }), secret: 'x' });
    const file = writeBackup(from, new Date(0));
    expect(file).not.toContain('secret');
    const to = storage({ 'actions-ring': saved({}), other: 'kept' });
    restoreBackup(readBackup(file), to);
    expect([...to.map.keys()].sort()).toEqual(['buttons', 'other']);
  });

  it('refuses a file that is not one', () => {
    expect(() => readBackup('{}')).toThrow();
    expect(() => readBackup('nonsense')).toThrow();
    expect(() => readBackup(JSON.stringify({ app: 'logi-clone', version: 1, stores: { buttons: '5' } }))).toThrow();
  });
});
