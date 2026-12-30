/**
 * The effect on KDE Wayland. Electron can neither cover a monitor without taking the keyboard nor read the
 * pointer, so the helper draws (`hidpp-helper --spotlight`) and a KWin script reports the pointer.
 */
import { spawn, type ChildProcess } from 'node:child_process';
import type { KdeReport } from '../platform/linux/kde';
import type { SpotlightSettings } from '../../shared/spotlight';
import { KWinWatch } from '../flow-engine/pointer';
import type { Point } from '../../shared/flow/layout';

/** One strip over any desktop: the script then reports every movement. */
const EVERYWHERE = [{ x: -100_000, y: -100_000, width: 200_000, height: 200_000 }];

export class WaylandSpotlight {
  private child: ChildProcess | null = null;
  private settings: SpotlightSettings | null = null;
  private pointer: Point | null = null;
  private readonly watch: KWinWatch;

  constructor(private readonly helper: string, dir: string, report: KdeReport = () => {}) {
    this.watch = new KWinWatch(dir, { at: (p) => { this.pointer = p; this.paint(); }, leave: () => {} }, 'spotlight', report);
  }

  /** Starts what takes a while, so that a press shows at once. */
  prepare(): void {
    this.spawnHelper();
    this.watch.prepare();
  }

  show(settings: SpotlightSettings): void {
    this.settings = settings;
    this.spawnHelper();
    this.watch.setZones(EVERYWHERE);
  }

  change(settings: SpotlightSettings): void {
    if (!this.settings) return;
    this.settings = settings;
    this.paint();
  }

  hide(): void {
    if (!this.settings) return;
    this.settings = null;
    this.pointer = null;
    this.watch.pause();
    this.child?.stdin?.write('null\n');
  }

  /** The helper leaves when its input closes, and takes the overlay with it. */
  close(): void {
    this.hide();
    this.watch.dispose();
    this.child?.stdin?.end();
    this.child = null;
  }

  private paint(): void {
    const { settings, pointer } = this;
    if (settings && pointer) this.child?.stdin?.write(`${JSON.stringify({ effect: settings.effect, settings, pointer })}\n`);
  }

  private spawnHelper(): void {
    if (this.child) return;
    const child = spawn(this.helper, ['--spotlight'], { stdio: ['pipe', 'ignore', 'pipe'] });
    child.stderr?.on('data', (data) => process.stderr.write(`[spotlight] ${data}`));
    const ended = () => { if (this.child === child) this.child = null; };
    child.on('error', ended);
    child.on('exit', ended);
    // A write to a helper that has just left must not bring the app down.
    child.stdin?.on('error', () => {});
    this.child = child;
  }
}
