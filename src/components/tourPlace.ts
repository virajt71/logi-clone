interface Box { left: number; top: number; width: number; height: number }
interface Size { width: number; height: number }

const GAP = 14;
const EDGE = 12;
const clamp = (v: number, low: number, high: number) => Math.max(low, Math.min(v, high));

export type Side = 'right' | 'left' | 'under' | 'over' | null;

/** Where the card goes: right of its target, left, under or over it, and in a bottom corner when none has room. */
export function placeCard(target: Box | null, card: Size, view: Size): { left: number; top: number; side: Side } {
  const maxLeft = view.width - card.width - EDGE;
  const maxTop = view.height - card.height - EDGE;
  if (!target) return { left: (view.width - card.width) / 2, top: (view.height - card.height) / 2, side: null };
  const beside = clamp(target.top + target.height / 2 - card.height / 2, EDGE, maxTop);
  const across = clamp(target.left + target.width / 2 - card.width / 2, EDGE, maxLeft);
  const right = target.left + target.width + GAP;
  if (right <= maxLeft) return { left: right, top: beside, side: 'right' };
  const left = target.left - GAP - card.width;
  if (left >= EDGE) return { left, top: beside, side: 'left' };
  const under = target.top + target.height + GAP;
  if (under <= maxTop) return { left: across, top: under, side: 'under' };
  const over = target.top - GAP - card.height;
  // No room anywhere: a bottom corner, as what the screens show is drawn around their middle.
  return over >= EDGE ? { left: across, top: over, side: 'over' } : { left: EDGE, top: maxTop, side: null };
}
