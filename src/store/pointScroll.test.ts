import { beforeEach, describe, expect, it } from 'vitest';
import { calloutLines, DEFAULTS, update, usePointScroll } from './pointScroll';

const lines = (id: 'scroll' | 'thumb' | 'pointer') => calloutLines(id, usePointScroll.getState());

describe('point and scroll', () => {
  beforeEach(() => update(DEFAULTS));

  it('starts with the observed values', () => {
    expect(lines('scroll')).toEqual(['Scroll direction: Standard', 'Smooth scrolling: Off', 'SmartShift: On']);
    expect(lines('thumb')).toEqual(['Speed: 50%', 'Scroll direction: Default']);
    expect(lines('pointer')).toEqual(['Speed: 50%']);
  });

  it('mirrors changes in the callouts', () => {
    update({ smartShift: false, scrollMode: 'Free spin', pointerSpeed: 72 });
    expect(lines('scroll')).toContain('SmartShift: Off');
    expect(lines('scroll').join()).not.toContain('Free spin');
    expect(lines('pointer')).toEqual(['Speed: 72%']);
  });
});
