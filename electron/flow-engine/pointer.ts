/**
 * Says where the pointer is while there are edges to cross. On KDE Wayland an application cannot read the
 * pointer, so a KWin script reports it, and only while it is in an edge strip. Elsewhere it is polled.
 *
 * The reports are D-Bus calls to a name nobody owns, read off the bus with dbus-monitor. The journal, which
 * the other KWin scripts use, hands lines over every quarter second: too slow to tell a brush from a push.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import { randomUUID } from 'node:crypto';
import path from 'node:path';
import type { Zone } from '../../shared/flow/edges';
import type { Point } from '../../shared/flow/layout';
import { writeFileAtomic } from '../atomic';
import { isKde, qdbus, qdbusAsync } from '../platform/linux/kde';

const POLL_MS = 16;
const INTERFACE = 'local.logiclone.Flow';

export interface PointerWatch {
  setZones(zones: Zone[]): void;
  /** After suspend. */
  reload(): void;
  dispose(): void;
}

export interface PointerListener {
  at(p: Point): void;
  leave(): void;
}

/** Runs inside KWin. It reports the pointer while it is in a strip, once when it leaves, and at the start. */
export function edgeScript(tag: string, zones: Area[]): string {
  const strips = JSON.stringify(zones.map(({ x, y, width, height }) => [x, y, width, height]));
  return `const strips = ${strips};
let inside = null;
const say = (value) => callDBus(${JSON.stringify(INTERFACE)}, '/Flow', ${JSON.stringify(INTERFACE)}, 'At', ${JSON.stringify(tag)} + value);
const report = () => {
  const c = workspace.cursorPos;
  const now = strips.some(([x, y, w, h]) => c.x >= x && c.x < x + w && c.y >= y && c.y < y + h);
  if (now) say(JSON.stringify([c.x, c.y]));
  else if (inside !== false) say('null');
  inside = now;
};
workspace.cursorPosChanged.connect(report);
report();
`;
}

/** The position in one line from dbus-monitor, null when it left the strips, undefined when the line is not ours. */
export function parsePointer(line: string, tag: string): Point | null | undefined {
  const at = line.indexOf(tag);
  if (at < 0) return undefined;
  try {
    // dbus-monitor puts the string in quotes.
    const value: unknown = JSON.parse(line.slice(at + tag.length).replace(/"\s*$/, ''));
    if (value === null) return null;
    if (Array.isArray(value) && value.every(Number.isFinite) && value.length === 2) return { x: value[0], y: value[1] };
  } catch { /* cut short */ }
  return undefined;
}

type Area = Pick<Zone, 'x' | 'y' | 'width' | 'height'>;

/** `name` keeps the script of one watcher apart from another's. */
export class KWinWatch implements PointerWatch {
  private monitor: ChildProcess | null = null;
  private timer: ReturnType<typeof setTimeout> | undefined;
  private zones: Area[] = [];
  private readonly tag = `LOGIFLOW-${randomUUID()} `;

  private loading: Promise<void> = Promise.resolve();
  private readonly script: string;

  constructor(private readonly dir: string, private readonly listener: PointerListener, private readonly name = 'flow') {
    this.script = `logi-clone-${name}`;
  }

  /** Listens ahead of time, so that the next zones take effect without the wait. */
  prepare(): void {
    if (!this.monitor) this.follow();
  }

  /** Takes the script out of KWin but goes on listening. */
  pause(): void {
    clearTimeout(this.timer);
    this.zones = [];
    this.queue(() => this.unload());
  }

  setZones(zones: Area[]): void {
    this.zones = zones;
    clearTimeout(this.timer);
    if (!zones.length) return this.stop();
    const starting = !this.monitor;
    if (starting) this.follow();
    // dbus-monitor needs a moment to start listening, or the first report is missed.
    this.timer = setTimeout(() => this.queue(() => this.load()), starting ? 500 : 0);
  }

  reload(): void {
    this.stop();
    this.setZones(this.zones);
  }

  dispose(): void {
    clearTimeout(this.timer);
    this.stop();
  }

  private follow(): void {
    const child = spawn('dbus-monitor', ['--session', `type='method_call',interface='${INTERFACE}'`], { stdio: ['ignore', 'pipe', 'ignore'] });
    let rest = '';
    child.stdout?.on('data', (chunk: Buffer) => {
      const lines = (rest + chunk.toString()).split('\n');
      rest = lines.pop() ?? '';
      for (const line of lines) {
        const p = parsePointer(line, this.tag);
        if (p === null) this.listener.leave();
        else if (p) this.listener.at(p);
      }
    });
    const ended = () => {
      if (this.monitor !== child) return;
      this.monitor = null;
      this.listener.leave();
      this.timer = setTimeout(() => this.setZones(this.zones), 2000);
    };
    child.on('error', ended);
    child.on('exit', ended);
    this.monitor = child;
  }

  /** One at a time, or a release could take out the script a later press has just put in. */
  private queue(step: () => Promise<void>): void {
    this.loading = this.loading.then(step);
  }

  private async unload(): Promise<void> {
    await qdbusAsync('org.kde.KWin', '/Scripting', 'org.kde.kwin.Scripting.unloadScript', this.script).catch(() => {});
  }

  private async load(): Promise<void> {
    await this.unload();
    try {
      const file = path.join(this.dir, `${this.name}-kwin.js`);
      writeFileAtomic(file, edgeScript(this.tag, this.zones));
      await qdbusAsync('org.kde.KWin', '/Scripting', 'org.kde.kwin.Scripting.loadScript', file, this.script);
      await qdbusAsync('org.kde.KWin', '/Scripting', 'org.kde.kwin.Scripting.start');
    } catch {
      console.warn(`[${this.name}] KWin is not reachable; the pointer cannot be followed`);
    }
  }

  private stop(): void {
    const monitor = this.monitor;
    this.monitor = null;
    if (!monitor) return;
    monitor.kill();
    try {
      qdbus('org.kde.KWin', '/Scripting', 'org.kde.kwin.Scripting.unloadScript', this.script);
    } catch { /* KWin or qdbus6 not available */ }
  }
}

class PollWatch implements PointerWatch {
  private timer: ReturnType<typeof setInterval> | undefined;

  constructor(private readonly read: () => Point, private readonly listener: PointerListener) {}

  setZones(zones: Zone[]): void {
    this.dispose();
    if (zones.length) this.timer = setInterval(() => this.listener.at(this.read()), POLL_MS);
  }

  reload(): void {}

  dispose(): void {
    clearInterval(this.timer);
    this.timer = undefined;
  }
}

/** Null where the pointer cannot be read: a Wayland desktop other than KDE. */
export function watchPointer(dir: string, read: () => Point, listener: PointerListener, env = process.env): PointerWatch | null {
  if (process.platform === 'linux' && env.XDG_SESSION_TYPE === 'wayland') {
    return isKde() ? new KWinWatch(dir, listener) : null;
  }
  return new PollWatch(read, listener);
}
