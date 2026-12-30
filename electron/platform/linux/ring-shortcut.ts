import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { writeFileAtomic } from '../../atomic';
import { supervise, type Supervised } from '../../supervise';
import { isKde, KWIN_UNREACHABLE, qdbus, qdbusAsync, type KdeReport } from './kde';
import { keepScript } from './keep-script';
import type { ShortcutStatus } from '../../../shared/ring/bridge';
import { kwinScript, SCRIPT_NAME, toKdeKey } from './kwin';

/** The name the script had before the app was renamed. KDE still holds its key until it is unregistered. */
const OLD_SCRIPT_NAME = 'logi-clone-ring';

/** Removes our script and shortcut. Also clears what a crashed run left behind. */
function unload(): void {
  try {
    qdbus('org.kde.KWin', '/Scripting', 'org.kde.kwin.Scripting.unloadScript', SCRIPT_NAME);
    // Without this KDE would keep the previous key for the same shortcut name.
    qdbus('org.kde.kglobalaccel', '/kglobalaccel', 'org.kde.KGlobalAccel.unregister', 'kwin', SCRIPT_NAME);
  } catch { /* KWin or qdbus6 not available */ }
}

async function unloadAsync(): Promise<void> {
  try {
    await qdbusAsync('org.kde.KWin', '/Scripting', 'org.kde.kwin.Scripting.unloadScript', SCRIPT_NAME);
  } catch { /* KWin or qdbus6 not available */ }
  for (const name of [SCRIPT_NAME, OLD_SCRIPT_NAME]) {
    try {
      await qdbusAsync('org.kde.kglobalaccel', '/kglobalaccel', 'org.kde.KGlobalAccel.unregister', 'kwin', name);
    } catch { /* KWin or qdbus6 not available */ }
  }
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
  private journal: Supervised | null = null;
  private stopKeeping: (() => void) | undefined;
  private queue: Promise<ShortcutStatus> = Promise.resolve('none');
  private active = false;
  private disposed = false;
  /** null until first set. '' still loads the script, which places the ring window. */
  private lastShortcut: string | null = null;
  private readonly tag = `TACTILERING-${randomUUID()}`;

  constructor(private readonly dir: string, private readonly onTrigger: () => void, private readonly report: KdeReport = () => {}) {}

  /** Loads the KWin script, with or without a shortcut. Serialized so rapid changes never interleave. */
  set(shortcut: string): Promise<ShortcutStatus> {
    this.lastShortcut = shortcut;
    this.stopKeeping ??= keepScript(SCRIPT_NAME, {
      wanted: () => !this.disposed && isKde(),
      load: () => this.set(this.lastShortcut ?? ''),
      unreachable: () => this.report(KWIN_UNREACHABLE),
      back: () => this.report(null)
    });
    const next = this.queue.then(() => this.applySet(shortcut), () => this.applySet(shortcut));
    this.queue = next;
    return next;
  }

  /** Re-applies the shortcut and restarts journal watching (e.g. after suspend/resume). */
  reload(): void {
    if (this.disposed || !isKde()) return;
    if (this.lastShortcut !== null) void this.set(this.lastShortcut);
  }

  private async applySet(shortcut: string): Promise<ShortcutStatus> {
    if (this.disposed || !isKde()) return 'unsupported';
    const key = shortcut ? toKdeKey(shortcut) : null;
    await unloadAsync();
    if (this.disposed) return 'none';
    try {
      const file = path.join(this.dir, 'ring-kwin.js');
      writeFileAtomic(file, kwinScript(key, process.pid, this.tag));
      await qdbusAsync('org.kde.KWin', '/Scripting', 'org.kde.kwin.Scripting.loadScript', file, SCRIPT_NAME);
      await qdbusAsync('org.kde.KWin', '/Scripting', 'org.kde.kwin.Scripting.start');
    } catch {
      return 'unsupported';
    }
    if (!shortcut) {
      this.active = false;
      this.stopJournal();
      return 'none';
    }
    if (!key) return 'invalid';
    this.active = true;
    this.watch();
    await new Promise((r) => setTimeout(r, 500));
    if (this.disposed) return 'none';
    return boundKey() === 'none' ? 'taken' : 'active';
  }

  /** KWin scripts can only reach us through their log output. */
  private watch(): void {
    if (this.journal || this.disposed || !this.active) return;
    this.journal = supervise(() => {
      const child = spawn('journalctl', ['--user', '--follow', '--lines=0', '--output=cat', '_COMM=kwin_wayland', '+', '_COMM=kwin_x11'], {
        stdio: ['ignore', 'pipe', 'ignore']
      });
      let rest = '';
      child.stdout?.on('data', (chunk: Buffer) => {
        const lines = (rest + chunk.toString()).split('\n');
        rest = lines.pop() ?? '';
        if (lines.some((l) => l.includes(this.tag))) this.onTrigger();
      });
      return child;
    }, { onMissing: () => this.report('journalctl was not found, so the ring shortcut is off.') });
  }

  private stopJournal(): void {
    this.journal?.stop();
    this.journal = null;
  }

  dispose(): void {
    this.disposed = true;
    this.active = false;
    this.stopKeeping?.();
    this.stopJournal();
    if (isKde()) unload();
  }
}
