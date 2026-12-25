import { beforeEach, expect, it } from 'vitest';
import { calloutLines, DEFAULTS, DURATIONS, durationLabel, isDefault, update, useBacklight } from './backlight';

beforeEach(() => update(DEFAULTS));

it('has 41 duration stops with the observed default', () => {
  expect(DURATIONS).toHaveLength(41);
  expect([0, 5, 10, 11, 14, 40].map(durationLabel)).toEqual(['5 sec', '30 sec', '55 sec', '1 min', '4 mins', '30 mins']);
  expect(DURATIONS[DEFAULTS.duration]).toBe(30);
});

it('describes the settings on the callouts', () => {
  expect(calloutLines('backlighting', useBacklight.getState())).toEqual(['Time Duration: 30 sec', 'Brightness: Auto']);
  update({ auto: false, pattern: 'Waves' });
  expect(calloutLines('backlighting', useBacklight.getState())[1]).toBe('Brightness: Level 4');
  expect(calloutLines('effects', useBacklight.getState())).toEqual(['Pattern: Waves']);
  expect(isDefault(useBacklight.getState())).toBe(false);
  update({ on: false });
  expect(calloutLines('effects', useBacklight.getState())).toEqual(['Disabled']);
});
