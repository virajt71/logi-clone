/**
 * Decides when the pointer has been pushed across a shared edge. It is told where the pointer is, or which
 * strip it is in; the pointer is never held or grabbed, so a handoff that fails leaves it where it was.
 */
import { arrival, zoneAt, type Zone } from '../../shared/flow/edges';
import type { Point } from '../../shared/flow/layout';

/** How long the pointer has to stay against the edge: a brush past it is not a crossing. */
export const DWELL_MS = 150;
/** No crossing this soon after one, or after an arrival. */
export const COOLDOWN_MS = 1000;

export class EdgeTrigger {
  private zones: Zone[] = [];
  private current: Zone | undefined;
  private timer: ReturnType<typeof setTimeout> | undefined;
  /** Until the first report: a pointer already resting at an edge was not pushed there. */
  private fresh = true;
  private quietUntil = 0;
  private busy = false;

  constructor(private readonly cross: (peerId: string, to: Point) => Promise<unknown>) {}

  setZones(zones: Zone[]): void {
    this.zones = zones;
    this.cancel();
    this.current = undefined;
    this.fresh = true;
  }

  /** The pointer's position. */
  at(p: Point): void {
    const zone = zoneAt(this.zones, p);
    if (!zone) return this.leave();
    // Still in the same strip: it keeps its time, and leaves from wherever it has slid to.
    if (zone === this.current) {
      this.point = p;
      return;
    }
    this.cancel();
    this.current = zone;
    this.point = p;
    // A push during the cool-down is ignored altogether, so that nothing bounces back.
    const ignored = this.fresh || this.busy || Date.now() < this.quietUntil;
    this.fresh = false;
    if (!ignored) this.timer = setTimeout(() => void this.fire(), DWELL_MS);
  }

  /** The pointer is in no strip. */
  leave(): void {
    this.cancel();
    this.current = undefined;
    this.fresh = false;
  }

  /** The pointer has just been put here by another computer: it may not go straight back. */
  arrived(): void {
    this.cancel();
    this.current = undefined;
    this.quietUntil = Date.now() + COOLDOWN_MS;
  }

  dispose(): void {
    this.cancel();
    this.zones = [];
  }

  private point: Point = { x: 0, y: 0 };

  private cancel(): void {
    clearTimeout(this.timer);
    this.timer = undefined;
  }

  private async fire(): Promise<void> {
    const zone = this.current;
    if (!zone) return;
    // Whatever happens, it takes another approach to try again: it stays in the same strip until it leaves.
    this.busy = true;
    try {
      await this.cross(zone.peerId, arrival(zone, this.point));
    } finally {
      this.busy = false;
      this.quietUntil = Date.now() + COOLDOWN_MS;
    }
  }
}
