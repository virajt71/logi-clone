import { beforeEach, expect, it, vi } from 'vitest';
import { useNav } from './nav';
import { INITIAL, useRing, useRingView } from './ring';
import { openRingFrom, saveAndReturn } from './ringReturn';

beforeEach(() => {
  useRing.setState(INITIAL);
  useNav.setState({ route: { screen: 'home' }, sections: {} });
  vi.stubGlobal('document', { querySelector: (s: string) => ({ scrollTop: s === '.panel-body' ? 120 : 0 }) });
});

it('goes back to the device, tab, profile and key it came from', () => {
  openRingFrom('keyboard', 'Brave', 'insert', 'link:keyboard:insert@Brave');
  expect(useNav.getState().route).toEqual({ screen: 'page', id: 'actions-ring' });
  expect(saveAndReturn()).toBe(true);
  expect(useNav.getState().route).toEqual({ screen: 'device', id: 'keyboard' });
  expect(useNav.getState().sections.keyboard).toBe('KEYS');
  expect(useRingView.getState()).toMatchObject({ editing: false, from: null, back: { profile: 'Brave', control: 'insert', scroll: { '.panel-body': 120 } } });
});

it('stays in the editor when the rings cannot be saved', () => {
  openRingFrom('mouse', 'global', 'back', 'link:mouse:back');
  const failing = vi.spyOn(useRing, 'setState').mockImplementationOnce(() => { throw new Error('full'); });
  expect(saveAndReturn()).toBe(false);
  failing.mockRestore();
  expect(useRingView.getState()).toMatchObject({ editing: true, from: { control: 'back' } });
  expect(useNav.getState().route).toEqual({ screen: 'page', id: 'actions-ring' });
  expect(saveAndReturn()).toBe(true);
});
