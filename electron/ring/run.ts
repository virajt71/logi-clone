/**
 * What the items of the Actions Ring do. Names missing from both tables need something the ring cannot
 * hold yet (which app, which page, which command) or a widget, and are reported as not available.
 */
import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

/** Items that are input, sent by the device helper. Values are its action ids. */
const KEYS: Record<string, string> = {
  'Play/Pause': 'play_pause',
  'Next Track': 'next_track',
  'Previous Track': 'prev_track',
  Stop: 'stop',
  'Toggle Mute': 'volume_mute',
  'Volume Up': 'volume_up',
  'Volume Down': 'volume_down',
  'Desktop left': 'desktop_left',
  'Desktop right': 'desktop_right',
  'Task view': 'task_view',
  'Show desktop': 'show_desktop',
  Screenshot: 'screenshot_area',
  Emoji: 'emoji',
  Calculator: 'calculator',
  'Lock Screen': 'lock',
  'Left click': 'mouse_left_click',
  'Middle click': 'mouse_middle_click',
  'Right click': 'mouse_right_click',
  Copy: 'copy',
  Cut: 'cut',
  Paste: 'paste',
  Undo: 'undo',
  Redo: 'redo'
};

/** What the app does itself. */
export interface Desktop {
  /** Opens a file or folder with whatever the desktop uses for it. */
  open(target: string): void;
  showApp(): void;
  home: string;
  documents: string;
}

export function sleepCommand(platform = process.platform): [string, string[]] {
  if (platform === 'win32') {
    return ['powershell.exe', ['-NoProfile', '-NonInteractive', '-Command',
      "Add-Type -AssemblyName System.Windows.Forms; [void][System.Windows.Forms.Application]::SetSuspendState('Suspend', $false, $false)"]];
  }
  return platform === 'darwin' ? ['/usr/bin/pmset', ['sleepnow']] : ['systemctl', ['suspend']];
}

const OWN: Record<string, (desktop: Desktop) => void> = {
  'File Manager': (d) => d.open(d.home),
  'Tactile': (d) => d.showApp(),
  Sleep: () => {
    const [program, args] = sleepCommand();
    execFile(program, args, (e) => { if (e) console.warn(`[ring] could not suspend: ${e.message}`); });
  },
  'New Note': (d) => {
    const dir = path.join(d.documents, 'Notes');
    const stamp = new Date().toLocaleString('sv').replace(/:/g, '.');
    const file = path.join(dir, `Note ${stamp}.txt`);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(file, '', { flag: 'a' });
    d.open(file);
  }
};

export type Step = { keys: string } | { own: (desktop: Desktop) => void };

export function stepFor(name: string): Step | null {
  if (Object.hasOwn(KEYS, name)) return { keys: KEYS[name]! };
  if (Object.hasOwn(OWN, name)) return { own: OWN[name]! };
  return null;
}
