/** Where the pop-up ring's items and the name of the chosen one go, in px from the ring's centre at Medium size. */
const RADIUS = 92;
/** From an item's centre to the near edge of its name. */
const GAP = 40;
/** The most a name takes: longer ones wrap, to three lines at most. The window is sized to hold it. */
export const LABEL = { width: 160, height: 61 };

export function bubblePlace(slot: number): { left: number; top: number } {
  const angle = (slot * Math.PI) / 4;
  return { left: Math.sin(angle) * RADIUS, top: -Math.cos(angle) * RADIUS };
}

/**
 * The name's anchor, on the item's outer side: above the top item, below the bottom one, beside the rest.
 * `x` and `y` are the share of its own width and height the name is moved by from that point.
 */
export function labelPlace(slot: number): { left: number; top: number; x: number; y: number } {
  const { left, top } = bubblePlace(slot);
  if (slot % 4 === 0) {
    const up = slot === 0;
    return { left, top: top + (up ? -GAP : GAP), x: -0.5, y: up ? -1 : 0 };
  }
  const right = slot < 4;
  return { left: left + (right ? GAP : -GAP), top, x: right ? 0 : -1, y: -0.5 };
}
