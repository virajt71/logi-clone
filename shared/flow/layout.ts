/** Where other computers' screens sit beside this one's. Pure geometry, in the screens' own pixels. */

export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface Display extends Rect {
  label: string;
}

export interface Point {
  x: number;
  y: number;
}

/** A stretch of edge shared with another computer: the pointer can cross here. */
export interface Crossing {
  /** The side of this computer's screen. */
  side: 'left' | 'right' | 'top' | 'bottom';
  /** Which of this computer's screens, and which of the other's. */
  local: number;
  remote: number;
  /** Along that side, in this computer's coordinates. */
  from: number;
  to: number;
}

/** The least two edges must share to count as joined. */
export const MIN_SHARED = 100;

export const shift = <T extends Rect>(r: T, by: Point): T => ({ ...r, x: r.x + by.x, y: r.y + by.y });

const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

const clamp = (value: number, low: number, high: number) => Math.min(Math.max(value, low), high);

/**
 * The place nearest to where a computer was dropped at which one of its screens touches one of ours and
 * none overlap. Anywhere along any outer edge is allowed. `others` are screens it must not cover.
 */
export function settle(local: Rect[], remote: Rect[], wanted: Point, others: Rect[] = []): Point {
  const taken = [...local, ...others];
  let best: Point | null = null;
  let distance = Infinity;
  for (const l of local) {
    for (const r of remote) {
      const shared = Math.min(MIN_SHARED, l.width, l.height, r.width, r.height);
      const alongY = clamp(wanted.y, l.y - r.y - r.height + shared, l.y + l.height - r.y - shared);
      const alongX = clamp(wanted.x, l.x - r.x - r.width + shared, l.x + l.width - r.x - shared);
      for (const at of [
        { x: l.x - r.x - r.width, y: alongY },
        { x: l.x + l.width - r.x, y: alongY },
        { x: alongX, y: l.y - r.y - r.height },
        { x: alongX, y: l.y + l.height - r.y }
      ]) {
        const d = Math.hypot(at.x - wanted.x, at.y - wanted.y);
        if (d >= distance) continue;
        if (remote.some((m) => taken.some((t) => overlaps(shift(m, at), t)))) continue;
        best = { x: Math.round(at.x), y: Math.round(at.y) };
        distance = d;
      }
    }
  }
  return best ?? wanted;
}

/** Where a computer goes before anyone has placed it: to the right of ours. */
export function beside(local: Rect[], remote: Rect[], others: Rect[] = []): Point {
  const right = Math.max(...[...local, ...others].map((r) => r.x + r.width));
  return settle(local, remote, {
    x: right - Math.min(...remote.map((r) => r.x)),
    y: Math.min(...local.map((r) => r.y)) - Math.min(...remote.map((r) => r.y))
  }, others);
}

/** Every stretch where one of our screens meets one of theirs. */
export function crossings(local: Rect[], remote: Rect[], offset: Point): Crossing[] {
  const found: Crossing[] = [];
  local.forEach((l, i) => remote.forEach((raw, j) => {
    const r = shift(raw, offset);
    const rows = { from: Math.max(l.y, r.y), to: Math.min(l.y + l.height, r.y + r.height) };
    const columns = { from: Math.max(l.x, r.x), to: Math.min(l.x + l.width, r.x + r.width) };
    const add = (side: Crossing['side'], span: { from: number; to: number }) => {
      if (span.to > span.from) found.push({ side, local: i, remote: j, ...span });
    };
    if (r.x + r.width === l.x) add('left', rows);
    if (r.x === l.x + l.width) add('right', rows);
    if (r.y + r.height === l.y) add('top', columns);
    if (r.y === l.y + l.height) add('bottom', columns);
  }));
  return found;
}

/** Displays as another computer or a file described them, keeping only what makes sense. */
export function parseDisplays(value: unknown): Display[] {
  if (!Array.isArray(value)) return [];
  const whole = (n: unknown, low: number, high: number): n is number => Number.isInteger(n) && (n as number) >= low && (n as number) <= high;
  return value.slice(0, 8).flatMap((d: Partial<Display> | null) =>
    d && whole(d.x, -100_000, 100_000) && whole(d.y, -100_000, 100_000) && whole(d.width, 1, 20_000) && whole(d.height, 1, 20_000)
      ? [{ x: d.x, y: d.y, width: d.width, height: d.height, label: typeof d.label === 'string' ? d.label.slice(0, 64) : '' }]
      : []);
}
