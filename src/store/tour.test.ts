import { beforeEach, describe, expect, it } from 'vitest';
import english from '../i18n/lang/en.txt?raw';
import { parse } from '../i18n';
import { useDeviceSettings } from './deviceSettings';
import { currentSection, useNav } from './nav';
import { backTour, chapterProgress, finishTour, nextTour, offerTour, startTour, tourSteps, useTour } from './tour';

const route = () => useNav.getState().route;
const at = () => useTour.getState().step;

describe('first-run tour', () => {
  beforeEach(() => {
    useTour.setState({ seen: false, step: null });
    useNav.setState({ route: { screen: 'home' }, sections: {} });
    useDeviceSettings.setState({ removed: [] });
  });

  it('opens by itself only until it has been finished or skipped', () => {
    offerTour();
    expect(at()).toBe(0);
    finishTour();
    expect(at()).toBeNull();
    offerTour();
    expect(at()).toBeNull();
    startTour();
    expect(at()).toBe(0);
  });

  it('moves through the screens in both directions and ends at Home', () => {
    startTour();
    nextTour(); nextTour(); nextTour();
    expect(route()).toEqual({ screen: 'device', id: 'mouse' });
    expect(currentSection(useNav.getState().sections, 'mouse')).toBe('BUTTONS');
    nextTour(); nextTour();
    expect(currentSection(useNav.getState().sections, 'mouse')).toBe('POINT AND SCROLL');
    backTour();
    expect(currentSection(useNav.getState().sections, 'mouse')).toBe('BUTTONS');
    finishTour();
    expect(route()).toEqual({ screen: 'home' });
    expect(useTour.getState().seen).toBe(true);
  });

  it('stays within its steps, and finishes after the last', () => {
    startTour();
    backTour();
    expect(at()).toBe(0);
    for (let i = 1; i < tourSteps([]).length; i++) nextTour();
    expect(at()).toBe(tourSteps([]).length - 1);
    nextTour();
    expect(at()).toBeNull();
    expect(useTour.getState().seen).toBe(true);
  });

  it('leaves out a device that was removed from Home', () => {
    const devices = tourSteps(['keyboard']).map((s) => s.route.screen === 'device' && s.route.id);
    expect(devices).not.toContain('keyboard');
    expect(devices).toContain('mouse');
    expect(tourSteps([]).length).toBe(12);
  });

  it('counts its steps by chapter, leaving out a chapter with no device', () => {
    const steps = tourSteps([]);
    expect(steps[0]!.kind).toBe('welcome');
    expect(steps.at(-1)!.kind).toBe('finish');
    const scroll = chapterProgress(steps, 5);
    expect(scroll.current).toEqual({ name: 'Mouse', n: 3, total: 4 });
    expect(scroll.chapters).toEqual([
      { name: 'Overview', fill: 100 }, { name: 'Mouse', fill: 75 }, { name: 'Keyboard', fill: 0 }, { name: 'Actions Ring', fill: 0 }
    ]);
    expect(chapterProgress(tourSteps(['keyboard']), 1).chapters.map((c) => c.name)).toEqual(['Overview', 'Mouse', 'Actions Ring']);
  });

  it('can finish straight into the screen to set up first', () => {
    startTour();
    finishTour({ id: 'mouse', section: 'FLOW' });
    expect(route()).toEqual({ screen: 'device', id: 'mouse' });
    expect(currentSection(useNav.getState().sections, 'mouse')).toBe('FLOW');
    expect(useTour.getState()).toMatchObject({ seen: true, step: null });
    startTour();
    finishTour({ id: 'actions-ring' });
    expect(route()).toEqual({ screen: 'page', id: 'actions-ring' });
  });

  it('has every title and text in the list that is translated', () => {
    const listed = new Set(parse(english).values());
    const missing = tourSteps([]).flatMap((s) => [s.title, s.text]).concat(
      'Continue', 'Back', 'Done', 'Show the tour', 'Overview', 'Mouse', 'Keyboard', 'Actions Ring', '{chapter} · {n} of {total}', 'Tour progress',
      'Skip the tour', '← → move · Esc skip', 'Take the tour', 'Skip for now', 'About 1 minute', 'Buttons, scrolling and per-app profiles',
      'Keys, backlighting and Easy-Switch', 'Flow and Actions Ring', 'Up to three computers, one shortcut ring', 'Mouse buttons',
      'Give a button a new job', 'Pair a computer', 'Move between screens', 'Set its shortcut', 'Replay any time: Settings → Show the tour')
      .filter((line) => !listed.has(line));
    expect(missing).toEqual([]);
  });
});
