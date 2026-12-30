/** Which effect a press shows: holding shows it, and a double-click and hold moves to the next one. */

export const DOUBLE_CLICK_MS = 400;
export const STILL_PX = 10;

interface Point { x: number; y: number }

export class SpotlightState {
  private index = 0;
  private down: { at: number; pointer: Point } | null = null;
  private click: { at: number; pointer: Point } | null = null;

  /** How many effects along to show, for a list of `count`. */
  press(now: number, pointer: Point, count: number): number {
    const last = this.click;
    const again = last && now - last.at <= DOUBLE_CLICK_MS && Math.hypot(pointer.x - last.pointer.x, pointer.y - last.pointer.y) <= STILL_PX;
    if (again) this.index++;
    this.click = null;
    this.down = { at: now, pointer };
    this.index %= Math.max(1, count);
    return this.index;
  }

  release(now: number, pointer: Point): void {
    // Only a short press can be the first half of a double-click.
    this.click = this.down && now - this.down.at < DOUBLE_CLICK_MS ? { at: now, pointer } : null;
    this.down = null;
  }
}
