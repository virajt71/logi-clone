import { describe, expect, it } from 'vitest';
import { beside, crossings, parseDisplays, settle } from './layout';

const laptop = { x: 0, y: 0, width: 1920, height: 1080 };
const wide = { x: 1920, y: 0, width: 2560, height: 1080 };
const pc = { x: 0, y: 0, width: 1920, height: 1080 };

describe('layout', () => {
  it('stacks a computer above a screen, anywhere along its edge', () => {
    const at = settle([laptop, wide], [pc], { x: 2300, y: -1000 });
    expect(at).toEqual({ x: 2300, y: -1080 });
    expect(crossings([laptop, wide], [pc], at)).toEqual([{ side: 'top', local: 1, remote: 0, from: 2300, to: 4220 }]);
  });

  it('can span two screens at once', () => {
    const found = crossings([laptop, wide], [pc], settle([laptop, wide], [pc], { x: 1000, y: 1100 }));
    expect(found.map((c) => [c.side, c.local, c.from, c.to])).toEqual([['bottom', 0, 1000, 1920], ['bottom', 1, 1920, 2920]]);
  });

  it('never lets screens overlap, and always leaves them touching', () => {
    const at = settle([laptop, wide], [pc], { x: 2000, y: 40 });
    expect(crossings([laptop, wide], [pc], at).length).toBeGreaterThan(0);
    expect(at.y === 1080 || at.y === -1080 || at.x >= 4480 || at.x <= -1920).toBe(true);
    // Dropped far away, it comes back to the nearest edge.
    expect(settle([laptop], [pc], { x: 9000, y: 9000 })).toEqual({ x: 1820, y: 1080 });
  });

  it('starts to the right, and keeps off other computers', () => {
    expect(beside([laptop, wide], [pc])).toEqual({ x: 4480, y: 0 });
    expect(beside([laptop], [pc], [{ x: 1920, y: 0, width: 1920, height: 1080 }])).not.toEqual({ x: 1920, y: 0 });
  });

  it('drops displays that make no sense', () => {
    expect(parseDisplays([{ ...pc, label: 'A' }, { x: 0, y: 0, width: 0, height: 1 }, null])).toEqual([{ ...pc, label: 'A' }]);
    expect(parseDisplays('nonsense')).toEqual([]);
  });
});
