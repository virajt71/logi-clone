/** Tells which application is in front, on KDE, so that its profile can be applied. */
import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { isKde, qdbus } from '../ring/desktop';

const SCRIPT_NAME = 'logi-clone-focus';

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
  private journal: ChildProcess | null = null;
  private readonly tag = `LOGIFOCUS-${randomUUID()} `;

  constructor(private readonly dir: string, private readonly onFocus: (ids: string[]) => void) {}

  /** Does nothing when already watching, or away from KDE. */
  start(): void {
    if (this.journal || !isKde()) return;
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
    child.on('error', () => { this.journal = null; });
    this.journal = child;
    // Give journalctl a moment to start following, or the first report is missed.
    setTimeout(() => this.load(), 500);
  }

  private load(): void {
    if (!this.journal) return;
    this.unload();
    try {
      const file = path.join(this.dir, 'focus-kwin.js');
      fs.writeFileSync(file, focusScript(this.tag));
      qdbus('org.kde.KWin', '/Scripting', 'org.kde.kwin.Scripting.loadScript', file, SCRIPT_NAME);
      qdbus('org.kde.KWin', '/Scripting', 'org.kde.kwin.Scripting.start');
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
    if (!this.journal) return;
    this.journal.kill();
    this.journal = null;
    this.unload();
  }
}
