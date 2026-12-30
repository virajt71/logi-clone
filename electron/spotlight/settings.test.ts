import { describe, expect, it } from 'vitest';
import { readSpotlight, resetSpotlight, SPOTLIGHT_DEFAULTS } from '../../shared/spotlight';

describe('resetSpotlight', () => {
  it('puts the sliders back and keeps the effect', () => {
    expect(resetSpotlight({ effect: 'laser', contrast: 5, highlightSize: 90, laserSize: 70, laserHue: 200 }))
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
