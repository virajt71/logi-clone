/** Tells which application is in front, on KDE, so that its profile can be applied. */
import { spawn } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import { writeFileAtomic } from '../../atomic';
import { supervise, type Supervised } from '../../supervise';
import { isKde, KWIN_UNREACHABLE, qdbus, qdbusAsync, type KdeReport } from './kde';
import { keepScript } from './keep-script';

const SCRIPT_NAME = 'tactile-focus';

/** Runs inside KWin. It reports only the window's application ids, never its title. */
export function focusScript(tag: string): string {
  return `const report = (w) => {
  if (w) print(${JSON.stringify(tag)} + JSON.stringify([String(w.desktopFileName), String(w.resourceClass)]));
};
workspace.windowActivated.connect(report);
report(workspace.activeWindow);
`;
}

/** The ids in one journal line, or null when the line is not a report. */
export function parseFocus(line: string, tag: string): string[] | null {
  const at = line.indexOf(tag);
  if (at < 0) return null;
  try {
    const ids: unknown = JSON.parse(line.slice(at + tag.length));
    return Array.isArray(ids) ? ids.filter((i): i is string => typeof i === 'string' && i !== '') : null;
  } catch {
    return null;
  }
}

export class FocusWatcher {
  private journal: Supervised | null = null;
  private loadTimer: ReturnType<typeof setTimeout> | undefined;
  private stopKeeping: (() => void) | undefined;
  private active = false;
  private readonly tag = `TACTILEFOCUS-${randomUUID()} `;

  constructor(private readonly dir: string, private readonly onFocus: (ids: string[]) => void, private readonly report: KdeReport = () => {}) {}

  /** Does nothing when already watching, or away from KDE. */
  start(): void {
    if (this.active || !isKde()) return;
    this.active = true;
    this.spawnJournal();
    this.stopKeeping = keepScript(SCRIPT_NAME, {
      wanted: () => this.active,
      load: () => this.load(),
      unreachable: () => this.report(KWIN_UNREACHABLE),
      back: () => this.report(null)
    });
    // Give journalctl a moment to start following, or the first report is missed.
    clearTimeout(this.loadTimer);
    this.loadTimer = setTimeout(() => void this.load(), 500);
  }

  /** Re-registers the KWin script and restarts journal watching (e.g. after suspend/resume). */
  reload(): void {
    if (!this.active || !isKde()) return;
    this.stopJournal();
    this.spawnJournal();
    clearTimeout(this.loadTimer);
    this.loadTimer = setTimeout(() => void this.load(), 500);
  }

  private spawnJournal(): void {
    if (this.journal || !this.active) return;
    this.journal = supervise(() => {
      const child = spawn('journalctl', ['--user', '--follow', '--lines=0', '--output=cat', '_COMM=kwin_wayland', '+', '_COMM=kwin_x11'], {
        stdio: ['ignore', 'pipe', 'ignore']
      });
      let rest = '';
      child.stdout?.on('data', (chunk: Buffer) => {
        const lines = (rest + chunk.toString()).split('\n');
        rest = lines.pop() ?? '';
        for (const line of lines) {
          const ids = parseFocus(line, this.tag);
          if (ids) this.onFocus(ids);
        }
      });
      return child;
    }, { onMissing: () => this.report('journalctl was not found, so application profiles are off.') });
  }

  private stopJournal(): void {
    this.journal?.stop();
    this.journal = null;
  }

  private async load(): Promise<void> {
    if (!this.active) return;
    try {
      await qdbusAsync('org.kde.KWin', '/Scripting', 'org.kde.kwin.Scripting.unloadScript', SCRIPT_NAME);
    } catch { /* KWin or qdbus6 not available */ }
    if (!this.active) return;
    try {
      const file = path.join(this.dir, 'focus-kwin.js');
      writeFileAtomic(file, focusScript(this.tag));
      await qdbusAsync('org.kde.KWin', '/Scripting', 'org.kde.kwin.Scripting.loadScript', file, SCRIPT_NAME);
      await qdbusAsync('org.kde.KWin', '/Scripting', 'org.kde.kwin.Scripting.start');
    } catch {
      console.warn('[devices] KWin is not reachable; only the global profile applies');
    }
  }

  private unload(): void {
    try {
      qdbus('org.kde.KWin', '/Scripting', 'org.kde.kwin.Scripting.unloadScript', SCRIPT_NAME);
    } catch { /* KWin or qdbus6 not available */ }
  }

  stop(): void {
    if (!this.active) return;
    this.active = false;
    this.stopKeeping?.();
    clearTimeout(this.loadTimer);
    this.loadTimer = undefined;
    this.stopJournal();
    this.unload();
  }
}
