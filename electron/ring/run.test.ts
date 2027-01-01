import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { DEFAULT_SLOTS, PLUGINS } from '../../shared/catalog/ring';
import { sleepCommand, stepFor, type Desktop } from './run';

const all = PLUGINS.flatMap((p) => p.categories.flatMap((c) => c.actions));

describe('Actions Ring items', () => {
  it('runs every item of the default ring except the AI one', () => {
    expect(DEFAULT_SLOTS.filter((n) => !stepFor(n!))).toEqual([]);
  });

  it('leaves out only what needs a parameter or a widget', () => {
    expect(all.filter((n) => !stepFor(n))).toEqual([
      'System Volume', 'Play Sound', 'Open application', 'Open web page', 'Explore AI', 'Clock', 'Date', 'Battery', 'CPU usage',
      'Keyboard shortcut', 'Run command', 'Switch Profile', 'Folder', 'Adapt to App On/Off'
    ]);
    expect(stepFor('toString')).toBeNull();
  });

  it('suspends each system its own way', () => {
    expect(sleepCommand('darwin')).toEqual(['/usr/bin/pmset', ['sleepnow']]);
    expect(sleepCommand('linux')).toEqual(['systemctl', ['suspend']]);
    expect(sleepCommand('win32')[0]).toBe('powershell.exe');
  });

  it('opens a new empty note, the home folder and the app', () => {
    const documents = fs.mkdtempSync(path.join(os.tmpdir(), 'tactile-ring-'));
    const desktop: Desktop = { open: vi.fn(), showApp: vi.fn(), home: '/home/someone', documents };
    for (const name of ['New Note', 'File Manager', 'Tactile']) {
      const step = stepFor(name)!;
      if ('own' in step) step.own(desktop);
    }
    const [note] = fs.readdirSync(path.join(documents, 'Notes'));
    expect(desktop.open).toHaveBeenNthCalledWith(1, path.join(documents, 'Notes', note!));
    expect(desktop.open).toHaveBeenNthCalledWith(2, '/home/someone');
    expect(desktop.showApp).toHaveBeenCalled();
    fs.rmSync(documents, { recursive: true });
  });
});
