/** Moving and turning monitors. Pure geometry; positions are in the desktop's own units. */
import type { Point, Rect } from './layout';

/** Degrees the picture is turned. */
export type Rotation = 0 | 90 | 180 | 270;
export const ROTATIONS: readonly Rotation[] = [0, 90, 180, 270];

export interface Monitor extends Rect {
  /** The system's name for the output; the same from one reading to the next. */
  id: string;
  label: string;
  rot: Rotation;
  /** Set where the system keeps one monitor at (0, 0), as Windows does with the main display. */
  primary?: boolean;
}

/** Where a monitor is to go. */
export interface Change {
  id: string;
  x: number;
  y: number;
  rot: Rotation;
}

export const isUpright = (rot: Rotation) => rot === 90 || rot === 270;

/** The monitor turned to `rot`, about its top left corner. */
export function rotated<T extends Rect & { rot: Rotation }>(m: T, rot: Rotation): T {
  const swap = isUpright(rot) !== isUpright(m.rot);
  return { ...m, rot, width: swap ? m.height : m.width, height: swap ? m.width : m.height };
}

/** How far a desktop must move for its main monitor, or its top left corner, to be at (0, 0). */
export function origin(list: (Rect & { primary?: boolean })[]): Point {
  const main = list.find((m) => m.primary);
  return main ? { x: main.x, y: main.y } : { x: Math.min(...list.map((m) => m.x)), y: Math.min(...list.map((m) => m.y)) };
}

export const overlaps = (a: Rect, b: Rect) => a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height;

/** The least two monitors keep in common where they meet. */
const SHARED = 100;

/**
 * A dropped monitor sits flush against the nearest of the others without covering any, as the systems require.
 * Edges that are within `near` of each other are lined up.
 */
export function snap<T extends Rect>(box: T, others: Rect[], near: number): T {
  const within = (v: number, low: number, high: number) => Math.max(low, Math.min(high, v));
  const level = (v: number, edges: number[]) => edges.find((e) => Math.abs(v - e) < near) ?? v;
  const spots = others.flatMap((o) => {
    const shareY = Math.min(SHARED, o.height, box.height), shareX = Math.min(SHARED, o.width, box.width);
    const y = level(within(box.y, o.y - box.height + shareY, o.y + o.height - shareY), [o.y, o.y + o.height - box.height]);
    const x = level(within(box.x, o.x - box.width + shareX, o.x + o.width - shareX), [o.x, o.x + o.width - box.width]);
    return [{ x: o.x - box.width, y }, { x: o.x + o.width, y }, { x, y: o.y - box.height }, { x, y: o.y + o.height }];
  });
  const free = spots.filter((p) => !others.some((o) => overlaps({ ...box, ...p }, o)));
  free.sort((p, q) => Math.hypot(p.x - box.x, p.y - box.y) - Math.hypot(q.x - box.x, q.y - box.y));
  return free[0] ? { ...box, ...free[0] } : box;
}

/** Flush along part of an edge, without covering. */
const touches = (a: Rect, b: Rect) => !overlaps(a, b) && a.x <= b.x + b.width && b.x <= a.x + a.width && a.y <= b.y + b.height && b.y <= a.y + a.height &&
  (Math.min(a.x + a.width, b.x + b.width) > Math.max(a.x, b.x) || Math.min(a.y + a.height, b.y + b.height) > Math.max(a.y, b.y));

/**
 * Turns one monitor. What was to its right or below moves along; anything that would then cover another, or
 * be left on its own, is put against its nearest neighbour.
 */
export function turn<T extends Rect & { rot: Rotation }>(list: T[], at: number, rot: Rotation): T[] {
  const was = list[at]!;
  const next = rotated(was, rot);
  const placed: T[] = [next];
  const out = [...list];
  out[at] = next;
  const away = (m: Rect) => Math.hypot(m.x + m.width / 2 - was.x - was.width / 2, m.y + m.height / 2 - was.y - was.height / 2);
  for (const i of list.map((_, n) => n).filter((n) => n !== at).sort((a, b) => away(list[a]!) - away(list[b]!))) {
    const m = list[i]!;
    const moved = {
      ...m,
      x: m.x >= was.x + was.width ? m.x + next.width - was.width : m.x,
      y: m.y >= was.y + was.height ? m.y + next.height - was.height : m.y
    };
    const fits = (c: T) => !placed.some((p) => overlaps(c, p)) && placed.some((p) => touches(c, p));
    out[i] = fits(moved) ? moved : fits(m) ? m : snap(moved, placed, 1);
    placed.push(out[i]!);
  }
  return out;
}

/** Whether these monitors differ against each other, which is when a computer's own settings must change. */
export function reshaped(before: (Rect & { id: string; rot: Rotation })[], after: (Rect & { id: string; rot: Rotation })[]): boolean {
  const shape = (list: typeof before) => {
    const at = origin(list);
    return list.map((m) => `${m.id}:${Math.round(m.x - at.x)},${Math.round(m.y - at.y)},${m.rot}`).sort().join(' ');
  };
  return shape(before) !== shape(after);
}

const finite = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) < 100_000;
const rotation = (v: unknown): v is Rotation => ROTATIONS.includes(v as Rotation);
const short = (v: unknown): v is string => typeof v === 'string' && v.length > 0 && v.length <= 128;

/** Monitors as another computer sent them; anything malformed is left out. */
export function parseMonitors(value: unknown): Monitor[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 8).flatMap((m: Partial<Monitor>) =>
    short(m?.id) && finite(m.x) && finite(m.y) && finite(m.width) && finite(m.height) && m.width > 0 && m.height > 0 && rotation(m.rot)
      ? [{ id: m.id, label: String(m.label ?? '').slice(0, 64), x: m.x, y: m.y, width: m.width, height: m.height, rot: m.rot, ...(m.primary === true ? { primary: true } : {}) }]
      : []);
}

export function parseChanges(value: unknown): Change[] {
  if (!Array.isArray(value)) return [];
  return value.slice(0, 8).flatMap((c: Partial<Change>) =>
    short(c?.id) && finite(c.x) && finite(c.y) && rotation(c.rot) ? [{ id: c.id, x: Math.round(c.x), y: Math.round(c.y), rot: c.rot }] : []);
}
