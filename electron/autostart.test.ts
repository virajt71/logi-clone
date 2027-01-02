import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { linuxAutostart, macAutostart, turnOnOnce, windowsAutostart } from './autostart';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'autostart-'));
afterAll(() => fs.rmSync(root, { recursive: true, force: true }));

describe('starting at sign-in', () => {
  it('writes a desktop entry that starts without a window, and removes it when off', () => {
    const entry = path.join(root, 'linux/autostart/tactile.desktop');
    const autostart = linuxAutostart(path.join(root, 'linux'), '/usr/bin/tactile');
    expect(autostart.enabled()).toBe(false);
    autostart.set(true);
    expect(fs.readFileSync(entry, 'utf8')).toContain('\nExec=/usr/bin/tactile --hidden\n');
    expect(autostart.enabled()).toBe(true);
    // As the desktop's own settings switch an entry off.
    fs.appendFileSync(entry, 'Hidden=true\n');
    expect(autostart.enabled()).toBe(false);
    autostart.set(false);
    expect(fs.existsSync(entry)).toBe(false);
  });

  it('asks macOS, which takes neither a program nor arguments', () => {
    const asked: unknown[] = [];
    let on = false;
    const autostart = macAutostart({
      setLoginItemSettings: (s) => { asked.push(s); on = s.openAtLogin === true; },
      getLoginItemSettings: () => ({ openAtLogin: on })
    });
    autostart.set(true);
    expect(autostart.enabled()).toBe(true);
    expect(asked).toEqual([{ openAtLogin: true }]);
  });

  it('asks Windows to start it without a window', () => {
    const asked: unknown[] = [];
    let on = false;
    const autostart = windowsAutostart({
      setLoginItemSettings: (s) => { asked.push(s); on = s.openAtLogin === true; },
      getLoginItemSettings: (s) => { asked.push(s); return { openAtLogin: on }; }
    }, 'C:\\Tactile.exe');
    autostart.set(true);
    expect(autostart.enabled()).toBe(true);
    expect(asked).toEqual([
      { openAtLogin: true, path: 'C:\\Tactile.exe', args: ['--hidden'] },
      { path: 'C:\\Tactile.exe', args: ['--hidden'] }
    ]);
  });

  it('is turned on the first time only, so that a later choice to leave it off stays', () => {
    const autostart = linuxAutostart(path.join(root, 'once'), '/usr/bin/tactile');
    const marker = path.join(root, 'once/chosen');
    turnOnOnce(autostart, marker);
    expect(autostart.enabled()).toBe(true);
    autostart.set(false);
    turnOnOnce(autostart, marker);
    expect(autostart.enabled()).toBe(false);
  });
});
