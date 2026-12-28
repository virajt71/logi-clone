import { describe, expect, it } from 'vitest';
import type { ConnectedDevice } from '../shared/devices';
import type { NotifyConfig } from '../shared/notify';
import { changes, parseSwitches, runningLow } from './notify';

const config: NotifyConfig = {
  lowBattery: true, lockKeys: true, micMute: false,
  text: { lowBattery: '{name} {charge}', capsOn: 'caps on', capsOff: 'caps off', numOn: 'num on', numOff: 'num off', scrollOn: 's on', scrollOff: 's off', micMuted: 'muted', micOn: 'mic on' }
};
const mouse = (percentage: number, status = 'discharging') =>
  [{ kind: 'mouse', name: 'MX Master 3', online: true, battery: { percentage, level: null, status } }] as unknown as ConnectedDevice[];

describe('notices', () => {
  it('tells only what changed and is switched on', () => {
    const before = parseSwitches('0 1 - 0');
    expect(changes(parseSwitches('- - - -'), before, config)).toEqual([]);
    expect(changes(before, parseSwitches('1 1 - 1'), config)).toEqual(['caps on']);
  });

  it('tells a low battery once, until it has been charged', () => {
    const told = new Set<string>();
    expect(runningLow(mouse(15), told)).toHaveLength(1);
    expect(runningLow(mouse(10), told)).toHaveLength(0);
    expect(runningLow(mouse(10, 'charging'), told)).toHaveLength(0);
    expect(runningLow(mouse(15), told)).toHaveLength(1);
  });
});
