import { describe, expect, it } from 'vitest';
import { lensPlace, readSpotlight, resetSpotlight, SPOTLIGHT_DEFAULTS } from '../../shared/spotlight';

describe('resetSpotlight', () => {
  it('puts the sliders back and keeps the effect', () => {
    expect(resetSpotlight({ effect: 'laser', contrast: 5, highlightSize: 90, laserSize: 70, laserHue: 200, magnifySize: 1, magnifyZoom: 35 }))
      .toEqual({ ...SPOTLIGHT_DEFAULTS, effect: 'laser' });
  });
});

describe('readSpotlight', () => {
  it('fills in and limits what was saved', () => {
    expect(readSpotlight(undefined)).toEqual(SPOTLIGHT_DEFAULTS);
    expect(readSpotlight({ effect: 'both', contrast: 900, laserHue: -4, laserSize: 'big' }))
      .toEqual({ ...SPOTLIGHT_DEFAULTS, contrast: 100, laserHue: 0 });
  });

  it('keeps one effect from settings that had a tick for each', () => {
    expect(readSpotlight({ highlight: true, laser: true }).effect).toBe('laser');
    expect(readSpotlight({ highlight: true, laser: false }).effect).toBe('highlight');
    expect(readSpotlight({ effect: 'highlight', laser: true }).effect).toBe('highlight');
  });
});

describe('magnify', () => {
  it('is an effect of its own, with its zoom kept between 1.5 and 4 times', () => {
    expect(readSpotlight({ effect: 'magnify' })).toMatchObject({ effect: 'magnify', magnifySize: 50, magnifyZoom: 20 });
    expect(readSpotlight({ magnifyZoom: 2 }).magnifyZoom).toBe(15);
    expect(readSpotlight({ magnifyZoom: 90 }).magnifyZoom).toBe(40);
  });

  // The helper draws the same on Linux, and its tests use these numbers too.
  const screen = { width: 1920, height: 1080 };
  const place = (x: number, y: number) => lensPlace({ x, y }, screen, { magnifySize: 50, magnifyZoom: 20 });

  it('puts the lens up and to the right, showing what is around the pointer', () => {
    expect(place(500, 600)).toEqual({ diameter: 270, centre: { x: 718.5, y: 381.5 }, source: { x: 432.5, y: 532.5, side: 135 } });
  });

  it('moves the lens to the other side where it would leave the screen', () => {
    expect(place(1900, 600).centre).toEqual({ x: 1681.5, y: 381.5 });
    expect(place(500, 20).centre).toEqual({ x: 718.5, y: 238.5 });
  });

  it('never lets the lens cover what it shows', () => {
    for (const [x, y] of [[0, 0], [1919, 0], [0, 1079], [1919, 1079], [960, 540]] as const) {
      for (const magnifyZoom of [15, 40]) {
        const { centre, diameter, source } = lensPlace({ x, y }, screen, { magnifySize: 100, magnifyZoom });
        const apart = (lensAt: number, from: number) => Math.abs(lensAt - (from + source.side / 2)) - diameter / 2 - source.side / 2;
        expect(Math.max(apart(centre.x, source.x), apart(centre.y, source.y))).toBeGreaterThan(0);
      }
    }
  });
});
