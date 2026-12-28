import { describe, expect, it } from 'vitest';
import { kwinScript, toKdeKey } from './kwin';

describe('toKdeKey', () => {
  it('converts the recorded shortcut', () => {
    expect(toKdeKey('Ctrl + Alt + R')).toBe('Ctrl+Alt+R');
    expect(toKdeKey('Super + Shift + ArrowUp')).toBe('Meta+Shift+Up');
  });

  it('rejects what could not work or be embedded safely', () => {
    for (const bad of ['', 'R', 'Shift + R', 'Ctrl + !', "Ctrl + ');evil('", 'Hyper + R']) expect(toKdeKey(bad)).toBeNull();
  });
});

it('registers the shortcut only when there is one', () => {
  expect(kwinScript('Ctrl+Alt+R', 42, 'TAG')).toContain('"Ctrl+Alt+R", () => print("TAG")');
  expect(kwinScript(null, 42, 'TAG')).not.toContain('registerShortcut');
});
