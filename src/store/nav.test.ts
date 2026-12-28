import { beforeEach, describe, expect, it } from 'vitest';
import { currentSection, useNav } from './nav';

const nav = () => useNav.getState();

describe('navigation', () => {
  beforeEach(() => useNav.setState({ route: { screen: 'home' }, sections: {} }));

  it('opens a device and returns home', () => {
    nav().open({ screen: 'device', id: 'mouse' });
    expect(nav().route).toEqual({ screen: 'device', id: 'mouse' });
    nav().back();
    expect(nav().route).toEqual({ screen: 'home' });
  });

  it('defaults to the first section and forgets it for a device on the way Home', () => {
    expect(currentSection(nav().sections, 'mouse')).toBe('BUTTONS');
    expect(currentSection(nav().sections, 'keyboard')).toBe('KEYS');
    nav().selectSection('mouse', 'FLOW');
    nav().back();
    expect(currentSection(nav().sections, 'mouse')).toBe('BUTTONS');
    expect(currentSection(nav().sections, 'keyboard')).toBe('KEYS');
  });
});
