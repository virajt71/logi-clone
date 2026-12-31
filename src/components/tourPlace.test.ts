import { describe, expect, it } from 'vitest';
import { placeCard } from './tourPlace';

const view = { width: 1000, height: 700 };
const card = { width: 300, height: 200 };
const box = (left: number, top: number, width: number, height: number) => ({ left, top, width, height });

describe('tour card placement', () => {
  it('stands in the middle without a target', () => {
    expect(placeCard(null, card, view)).toEqual({ left: 350, top: 250, side: null });
  });

  it('stands beside, under or over its target without covering it', () => {
    expect(placeCard(box(100, 200, 200, 200), card, view)).toEqual({ left: 314, top: 200, side: 'right' });
    expect(placeCard(box(880, 200, 100, 200), card, view)).toEqual({ left: 566, top: 200, side: 'left' });
    expect(placeCard(box(100, 60, 800, 200), card, view)).toEqual({ left: 350, top: 274, side: 'under' });
    expect(placeCard(box(100, 400, 800, 250), card, view)).toEqual({ left: 350, top: 186, side: 'over' });
  });

  it('takes a bottom corner of a target that fills the window, leaving its middle free', () => {
    expect(placeCard(box(20, 80, 960, 600), card, view)).toEqual({ left: 12, top: 488, side: null });
  });
});
