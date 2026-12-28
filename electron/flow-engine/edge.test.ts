import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { arrival, INSET, zoneAt, zones } from '../../shared/flow/edges';
import { DWELL_MS, EdgeTrigger } from './edge';
import { edgeScript, parsePointer } from './pointer';

const laptop = { x: 0, y: 0, width: 1920, height: 1080, label: 'laptop' };
const wide = { x: 1920, y: 0, width: 2560, height: 1080, label: 'wide' };
const pc = { x: 0, y: 0, width: 1920, height: 1080, label: 'pc' };
// The other computer sits above the ultrawide, overhanging its right end: only x 3200 to 4480 is shared.
const offset = { x: 3200, y: -1080 };
const here = zones([laptop, wide], [{ peerId: 'pc', screens: [pc], offset }]);
// The same arrangement seen from there.
const there = zones([pc], [{ peerId: 'linux', screens: [laptop, wide], offset: { x: -offset.x, y: -offset.y } }]);

describe('zones', () => {
  it('covers only the part of the edge the screens share, both ways', () => {
    expect(here.map(({ side, x, y, width, height }) => ({ side, x, y, width, height })))
      .toEqual([{ side: 'top', x: 3200, y: 0, width: 1280, height: 2 }]);
    expect(there.map(({ side, x, y, width, height }) => ({ side, x, y, width, height })))
      .toEqual([{ side: 'bottom', x: 0, y: 1078, width: 1280, height: 2 }]);
    expect(zoneAt(here, { x: 3199, y: 0 })).toBeUndefined();
    expect(zoneAt(here, { x: 3200, y: 0 })).toBeDefined();
    expect(zoneAt(here, { x: 1000, y: 0 })).toBeUndefined();
    expect(zoneAt(there, { x: 1280, y: 1079 })).toBeUndefined();
  });

  it('arrives just inside the matching edge at the same place along it', () => {
    expect(arrival(here[0], { x: 3500, y: 0 })).toEqual({ x: 300, y: 1079 - INSET });
    expect(arrival(there[0], { x: 300, y: 1079 })).toEqual({ x: 3500, y: INSET });
  });

  it('crosses sideways too', () => {
    const [zone] = zones([laptop, wide], [{ peerId: 'pc', screens: [pc], offset: { x: -1920, y: 700 } }]);
    expect([zone.side, zone.x, zone.y, zone.height]).toEqual(['left', 0, 700, 380]);
    expect(arrival(zone, { x: 0, y: 900 })).toEqual({ x: 1919 - INSET, y: 200 });
  });
});

describe('KWin reports', () => {
  it('is told the strips and read back from the bus', () => {
    const script = edgeScript('T ', here);
    const printed: string[] = [];
    let moved = () => {};
    const workspace = { cursorPos: { x: 100, y: 500 }, cursorPosChanged: { connect: (f: () => void) => { moved = f; } } };
    const call = (...args: string[]) => printed.push(`   string "${args[4]}"`);
    new Function('workspace', 'callDBus', script)(workspace, call);
    for (const cursorPos of [{ x: 120, y: 500 }, { x: 3500, y: 0 }, { x: 3500, y: 90 }, { x: 3500, y: 99 }]) {
      workspace.cursorPos = cursorPos;
      moved();
    }
    expect(printed.map((l) => parsePointer(l, 'T '))).toEqual([null, { x: 3500, y: 0 }, null]);
    expect(parsePointer('something else', 'T ')).toBeUndefined();
  });
});

describe('EdgeTrigger', () => {
  beforeEach(() => { vi.useFakeTimers(); });
  afterEach(() => { vi.useRealTimers(); });

  function make() {
    const crossed: [string, { x: number; y: number }][] = [];
    const trigger = new EdgeTrigger(async (peerId, to) => { crossed.push([peerId, to]); });
    trigger.setZones(here);
    return { trigger, crossed };
  }
  const push = async (t: EdgeTrigger, x: number, ms = DWELL_MS) => {
    t.at({ x, y: 500 });
    t.at({ x, y: 0 });
    await vi.advanceTimersByTimeAsync(ms);
  };

  it('crosses when the pointer stays against the edge, with nothing clicked', async () => {
    const { trigger, crossed } = make();
    await push(trigger, 3500, DWELL_MS - 1);
    expect(crossed).toEqual([]);
    await vi.advanceTimersByTimeAsync(1);
    expect(crossed).toEqual([['pc', { x: 300, y: 1079 - INSET }]]);
  });

  it('ignores a brush, and the part of the edge that is not shared', async () => {
    const { trigger, crossed } = make();
    await push(trigger, 3500, DWELL_MS - 50);
    trigger.at({ x: 3500, y: 40 });
    await push(trigger, 3000, 1000);
    expect(crossed).toEqual([]);
  });

  it('does not repeat while the pointer rests there, and does after leaving', async () => {
    const { trigger, crossed } = make();
    await push(trigger, 3500);
    trigger.at({ x: 3600, y: 0 });
    await vi.advanceTimersByTimeAsync(5000);
    expect(crossed).toHaveLength(1);
    await push(trigger, 3500);
    expect(crossed).toHaveLength(2);
  });

  it('does not bounce back on arrival', async () => {
    const { trigger, crossed } = make();
    trigger.arrived();
    // Pushed straight back, and held there: ignored altogether.
    await push(trigger, 3500, 3000);
    expect(crossed).toEqual([]);
    await push(trigger, 3500);
    expect(crossed).toHaveLength(1);
  });

  it('does not send away a pointer that was already resting at the edge', async () => {
    const { trigger, crossed } = make();
    // As when the mouse is brought back by its button and the arrangement is read again.
    trigger.setZones(here);
    trigger.at({ x: 3500, y: 0 });
    await vi.advanceTimersByTimeAsync(2000);
    expect(crossed).toEqual([]);
  });
});
