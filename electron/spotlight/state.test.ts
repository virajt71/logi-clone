import { describe, expect, it } from 'vitest';
import { readSpotlight, SPOTLIGHT_DEFAULTS } from '../../shared/spotlight';
import { SpotlightState } from './state';

const here = { x: 100, y: 100 };

describe('SpotlightState', () => {
  it('keeps the effect over separate presses', () => {
    const s = new SpotlightState();
    expect(s.press(0, here, 2)).toBe(0);
    s.release(2000, here);
    expect(s.press(2100, here, 2)).toBe(0);
  });

  it('moves on with a double-click and hold, and remembers it', () => {
    const s = new SpotlightState();
    s.press(0, here, 2);
    s.release(100, here);
    expect(s.press(300, here, 2)).toBe(1);
    s.release(3000, here);
    expect(s.press(9000, here, 2)).toBe(1);
    s.release(9100, here);
    expect(s.press(9200, here, 2)).toBe(0);
  });

  it('does not move on when the second press is late or the pointer has moved', () => {
    const s = new SpotlightState();
    s.press(0, here, 2);
    s.release(100, here);
    expect(s.press(600, here, 2)).toBe(0);
    s.release(700, here);
    expect(s.press(800, { x: 140, y: 100 }, 2)).toBe(0);
  });

  it('stays within the effects that are ticked', () => {
    const s = new SpotlightState();
    s.press(0, here, 2);
    s.release(100, here);
    s.press(200, here, 2);
    s.release(2000, here);
    expect(s.press(3000, here, 1)).toBe(0);
  });
});

describe('readSpotlight', () => {
  it('fills in and limits what was saved, keeping one effect on', () => {
    expect(readSpotlight(undefined)).toEqual(SPOTLIGHT_DEFAULTS);
    expect(readSpotlight({ highlight: false, laser: false, contrast: 900, laserHue: -4, laserSize: 'big' }))
      .toEqual({ ...SPOTLIGHT_DEFAULTS, highlight: true, contrast: 100, laserHue: 0 });
  });
});
