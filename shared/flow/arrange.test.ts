import { describe, expect, it } from 'vitest';
import { origin, overlaps, parseChanges, parseMonitors, reshaped, snap, turn, type Monitor } from './arrange';

const at = (id: string, x: number, y: number, width = 1920, height = 1080): Monitor => ({ id, label: id, x, y, width, height, rot: 0 });

describe('arranging monitors', () => {
  it('puts a dropped monitor flush against its nearest neighbour, lining up edges that are close', () => {
    expect(snap(at('b', 2100, 30), [at('a', 0, 0)], 60)).toMatchObject({ x: 1920, y: 0 });
    expect(snap(at('b', 300, -900), [at('a', 0, 0)], 60)).toMatchObject({ x: 300, y: -1080 });
  });

  it('never leaves one monitor covering another', () => {
    const placed = snap(at('c', 1000, 0), [at('a', 0, 0), at('b', 1920, 0)], 60);
    expect(placed.y === -1080 || placed.y === 1080 || placed.x === -1920 || placed.x === 3840).toBe(true);
  });

  it('turns a monitor and closes up what was beyond it', () => {
    const [a, b, c] = turn([at('a', 0, 0), at('b', 1920, 0, 2560), at('c', 4480, 0)], 1, 90);
    expect([a!.x, b!.width, b!.height, c!.x]).toEqual([0, 1080, 2560, 3000]);
    expect(turn([a!, b!, c!], 1, 0).map((m) => m.x)).toEqual([0, 1920, 4480]);
  });

  it('leaves nothing covered or on its own after a turn, whatever the layout', () => {
    // One above another, with two more beside the lower one.
    const list = [at('a', 0, 0), at('b', 0, 1080, 2560), at('c', 2560, 1080), at('d', 4480, 1080, 2560, 1440)];
    for (let n = 0; n < list.length; n++) {
      for (const rot of [90, 180, 270] as const) {
        const out = turn(list, n, rot);
        out.forEach((m, i) => {
          expect(out.some((o, j) => j !== i && overlaps(m, o)), `${m.id} covered after turning ${list[n]!.id} ${rot}`).toBe(false);
          expect(out.some((o, j) => j !== i && o.x <= m.x + m.width && m.x <= o.x + o.width && o.y <= m.y + m.height && m.y <= o.y + o.height), `${m.id} alone`).toBe(true);
        });
      }
    }
  });

  it('knows when a computer\'s own settings must change, and not when only its place does', () => {
    const before = [at('a', 0, 0), at('b', 1920, 0)];
    expect(reshaped(before, before.map((m) => ({ ...m, x: m.x + 500 })))).toBe(false);
    expect(reshaped(before, [before[0]!, { ...before[1]!, y: 200 }])).toBe(true);
    expect(reshaped(before, [before[0]!, { ...before[1]!, rot: 180 }])).toBe(true);
  });

  it('measures from the main monitor where there is one', () => {
    expect(origin([at('a', -1920, 0), { ...at('b', 0, 0), primary: true }])).toEqual({ x: 0, y: 0 });
    expect(origin([at('a', -1920, 40), at('b', 0, 0)])).toEqual({ x: -1920, y: 0 });
  });

  it('drops anything malformed that another computer sends', () => {
    expect(parseMonitors([at('a', 0, 0), { id: 'x', x: 'no' }, { ...at('b', 0, 0), rot: 45 }, null])).toHaveLength(1);
    expect(parseChanges([{ id: 'a', x: 1.4, y: 0, rot: 90 }, { id: 'b', x: 1e9, y: 0, rot: 0 }, 'junk'])).toEqual([{ id: 'a', x: 1, y: 0, rot: 90 }]);
    expect(parseChanges('junk')).toEqual([]);
  });
});
