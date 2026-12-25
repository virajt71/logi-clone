import { execFileSync, spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { ShortcutStatus } from '../../shared/ring/bridge';
import { kwinScript, SCRIPT_NAME, toKdeKey } from './kwin';

export const isKde = () => process.platform === 'linux' && (process.env.XDG_CURRENT_DESKTOP ?? '').split(':').includes('KDE');

export const qdbus = (...args: string[]) => execFileSync('qdbus6', args, { encoding: 'utf8', timeout: 3000, stdio: ['ignore', 'pipe', 'ignore'] }).trim();

/** Removes our script and shortcut. Also clears what a crashed run left behind. */
function unload(): void {
  try {
    qdbus('org.kde.KWin', '/Scripting', 'org.kde.kwin.Scripting.unloadScript', SCRIPT_NAME);
    // Without this KDE would keep the previous key for the same shortcut name.
    qdbus('org.kde.kglobalaccel', '/kglobalaccel', 'org.kde.KGlobalAccel.unregister', 'kwin', SCRIPT_NAME);
  } catch { /* KWin or qdbus6 not available */ }
}

/** KDE leaves the key as "none" when something else already owns it. */
function boundKey(): string | null {
  try {
    const config = process.env.XDG_CONFIG_HOME ?? path.join(os.homedir(), '.config');
    const line = fs.readFileSync(path.join(config, 'kglobalshortcutsrc'), 'utf8').split('\n').find((l) => l.startsWith(`${SCRIPT_NAME}=`));
    return line?.slice(SCRIPT_NAME.length + 1).split(',')[0] ?? null;
  } catch {
    return null;
  }
}

export class DesktopShortcut {
  private journal: ChildProcess | null = null;
  private readonly tag = `LOGIRING-${randomUUID()}`;

  constructor(private readonly dir: string, private readonly onTrigger: () => void) {}

  /** Loads the KWin script, with or without a shortcut. The script also positions the ring window. */
  async set(shortcut: string): Promise<ShortcutStatus> {
    if (!isKde()) return 'unsupported';
    const key = shortcut ? toKdeKey(shortcut) : null;
    unload();
    try {
      const file = path.join(this.dir, 'ring-kwin.js');
      fs.writeFileSync(file, kwinScript(key, process.pid, this.tag));
      qdbus('org.kde.KWin', '/Scripting', 'org.kde.kwin.Scripting.loadScript', file, SCRIPT_NAME);
      qdbus('org.kde.KWin', '/Scripting', 'org.kde.kwin.Scripting.start');
    } catch {
      return 'unsupported';
    }
    if (!shortcut) return 'none';
    if (!key) return 'invalid';
    this.watch();
    await new Promise((r) => setTimeout(r, 500));
    return boundKey() === 'none' ? 'taken' : 'active';
  }

  /** KWin scripts can only reach us through their log output. */
  private watch(): void {
    if (this.journal) return;
    const child = spawn('journalctl', ['--user', '--follow', '--lines=0', '--output=cat', '_COMM=kwin_wayland', '+', '_COMM=kwin_x11'], {
      stdio: ['ignore', 'pipe', 'ignore']
    });
    let rest = '';
    child.stdout?.on('data', (chunk: Buffer) => {
      const lines = (rest + chunk.toString()).split('\n');
      rest = lines.pop() ?? '';
      if (lines.some((l) => l.includes(this.tag))) this.onTrigger();
    });
    child.on('error', () => { this.journal = null; });
    this.journal = child;
  }

  dispose(): void {
    this.journal?.kill();
    this.journal = null;
    if (isKde()) unload();
  }
}
