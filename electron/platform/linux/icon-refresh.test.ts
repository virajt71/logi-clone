import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { refreshIcons } from './icon-refresh';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'icons-'));
afterAll(() => fs.rmSync(root, { recursive: true, force: true }));

describe('telling the desktop its icons are out of date', () => {
  it('does so on the first run and whenever an icon has changed, and not otherwise', () => {
    const icon = path.join(root, 'icon.svg');
    const marker = path.join(root, 'data/icons.seen');
    let told = 0;
    const run = () => refreshIcons([icon, path.join(root, 'missing.svg')], marker, () => told++);

    fs.writeFileSync(icon, '<svg>old</svg>');
    run();
    run();
    expect(told).toBe(1);

    fs.writeFileSync(icon, '<svg>new</svg>');
    run();
    run();
    expect(told).toBe(2);
  });

  it('tries again next time when the desktop could not be told', () => {
    const marker = path.join(root, 'data/failed.seen');
    const run = () => refreshIcons([], marker, () => { throw new Error('no dbus-send'); });
    expect(run).not.toThrow();
    expect(fs.existsSync(marker)).toBe(false);
  });
});
