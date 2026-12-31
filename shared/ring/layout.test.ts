import { describe, expect, it } from 'vitest';
import { RING_WINDOW } from './bridge';
import { bubblePlace, LABEL, labelPlace } from './layout';

const BUBBLE = 31; // half a chosen item: 56 px, grown by 8 %, plus a pixel

/** The room the longest name can take, in px from the ring's centre. */
const room = (i: number) => {
  const { left, top, x, y } = labelPlace(i);
  const l = left + x * LABEL.width, t = top + y * LABEL.height;
  return { l, t, r: l + LABEL.width, b: t + LABEL.height };
};

describe.each([0, 1, 2, 3, 4, 5, 6, 7])('the name of the item in slot %i', (i) => {
  const box = room(i);

  it('fits inside the window', () => {
    expect(box.l).toBeGreaterThanOrEqual(-RING_WINDOW.width / 2);
    expect(box.r).toBeLessThanOrEqual(RING_WINDOW.width / 2);
    expect(box.t).toBeGreaterThanOrEqual(-RING_WINDOW.height / 2);
    expect(box.b).toBeLessThanOrEqual(RING_WINDOW.height / 2);
  });

  it('covers no item', () => {
    for (let other = 0; other < 8; other++) {
      const at = bubblePlace(other);
      const apart = box.r <= at.left - BUBBLE || box.l >= at.left + BUBBLE || box.b <= at.top - BUBBLE || box.t >= at.top + BUBBLE;
      expect(apart, `slot ${other}`).toBe(true);
    }
  });

  it('is farther from the centre than its item', () => {
    const at = bubblePlace(i);
    expect(Math.hypot((box.l + box.r) / 2, (box.t + box.b) / 2)).toBeGreaterThan(Math.hypot(at.left, at.top));
  });
});
