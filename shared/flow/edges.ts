/** Where the pointer can cross to another computer, and where it arrives there. Pure geometry. */
import { crossings, settle, shift, type Display, type Point, type Rect } from './layout';

/** How far inside the other screen the pointer arrives, so that it is clear of the edge it came through. */
export const INSET = 24;

/** How deep the strip is: scaled screens can report the last pixel one short. */
export const DEPTH = 2;

/** A thin strip along a shared edge. The pointer resting in it is pushing across. */
export interface Zone extends Rect {
  peerId: string;
  side: 'left' | 'right' | 'top' | 'bottom';
  /** Where the other computer's desktop sits, in this one's coordinates. */
  offset: Point;
  /** The other computer's screen beyond this strip, in its own coordinates. */
  remote: Rect;
}

export interface Neighbour {
  peerId: string;
  screens: Display[];
  offset: Point;
}

/**
 * The strips for every computer that has been placed. They cover only where screens actually overlap,
 * and are what the arrangement lights up.
 */
export function zones(local: Display[], peers: Neighbour[]): Zone[] {
  const found: Zone[] = [];
  const others: Rect[] = [];
  for (const { peerId, screens, offset: saved } of peers) {
    if (!screens.length || !local.length) continue;
    const offset = settle(local, screens, saved, others);
    others.push(...screens.map((s) => shift(s, offset)));
    for (const c of crossings(local, screens, offset)) {
      const l = local[c.local];
      const along = { from: c.from, length: c.to - c.from };
      const strip = c.side === 'left' || c.side === 'right'
        ? { x: c.side === 'left' ? l.x : l.x + l.width - DEPTH, y: along.from, width: DEPTH, height: along.length }
        : { x: along.from, y: c.side === 'top' ? l.y : l.y + l.height - DEPTH, width: along.length, height: DEPTH };
      found.push({ ...strip, peerId, side: c.side, offset, remote: screens[c.remote] });
    }
  }
  return found;
}

export const zoneAt = (all: Zone[], p: Point): Zone | undefined =>
  all.find((z) => p.x >= z.x && p.x < z.x + z.width && p.y >= z.y && p.y < z.y + z.height);

/** Where a pointer leaving at `p` appears, in the other computer's coordinates. */
export function arrival(zone: Zone, p: Point): Point {
  const { remote: r, offset, side } = zone;
  const within = (v: number, low: number, size: number) => Math.min(Math.max(v, low), low + size - 1);
  const x = side === 'right' ? r.x + INSET : side === 'left' ? r.x + r.width - 1 - INSET : within(p.x - offset.x, r.x, r.width);
  const y = side === 'bottom' ? r.y + INSET : side === 'top' ? r.y + r.height - 1 - INSET : within(p.y - offset.y, r.y, r.height);
  return { x: Math.round(x), y: Math.round(y) };
}
