import { beforeEach, describe, expect, it } from 'vitest';
import { calloutLines, INITIAL, pointScrollApps, settingsOf, update, usePointScroll } from './pointScroll';

const lines = (id: 'scroll' | 'thumb' | 'pointer', profile = 'global') => calloutLines(id, settingsOf(usePointScroll.getState(), profile));

describe('point and scroll', () => {
  beforeEach(() => usePointScroll.setState(INITIAL));

  it('starts with the observed values', () => {
    expect(lines('scroll')).toEqual(['Speed: 50%', 'Acceleration: On', 'Scroll direction: Standard', 'Smooth scrolling: On', 'SmartShift: On']);
    expect(lines('thumb')).toEqual(['Speed: 50%', 'Scroll direction: Default']);
    expect(lines('pointer')).toEqual(['Speed: 50%']);
  });

  it('mirrors changes in the callouts', () => {
    update('global', { smartShift: false, scrollMode: 'Free spin', pointerSpeed: 72 });
    expect(lines('scroll')).toContain('SmartShift: Off');
    expect(lines('scroll').join()).not.toContain('Free spin');
    expect(lines('pointer')).toEqual(['Speed: 72%']);
  });

  it('keeps each application separate', () => {
    pointScrollApps.addApps(['Zed']);
    update('Zed', { pointerSpeed: 10 });
    expect(lines('pointer', 'Zed')).toEqual(['Speed: 10%']);
    expect(lines('pointer')).toEqual(['Speed: 50%']);
    pointScrollApps.removeApp('Zed');
    expect(lines('pointer', 'Zed')).toEqual(['Speed: 50%']);
  });
});
