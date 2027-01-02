import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { APP_ICON, trayImage } from './tray';

vi.mock('electron', () => ({
  Menu: {}, Tray: class {},
  nativeImage: { createFromPath: (file: string) => ({ file, resize: (to: object) => ({ file, to }) }) }
}));

describe('the tray icon', () => {
  it('is a template image of its own on macOS, left at its size', () => {
    const image = trayImage('darwin') as unknown as { file: string; to?: object };
    // Electron takes the name to mean a template, and finds the @2x one beside it.
    expect(path.basename(image.file)).toBe('trayTemplate.png');
    expect(image.to).toBeUndefined();
    for (const [name, side] of [['trayTemplate.png', 18], ['trayTemplate@2x.png', 36]] as const) {
      const png = fs.readFileSync(path.join(__dirname, '../assets', name));
      expect([png.readUInt32BE(16), png.readUInt32BE(20)]).toEqual([side, side]);
    }
  });

  it('is the app icon made small on Linux', () => {
    const image = trayImage('linux') as unknown as { file: string; to: object };
    // Which file that is was settled when the module loaded: the .ico where the test itself runs on Windows.
    expect(image.file).toBe(APP_ICON);
    expect(image.to).toEqual({ width: 32, height: 32 });
  });
});
