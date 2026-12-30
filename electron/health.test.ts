import { describe, expect, it, vi } from 'vitest';
import { Health } from './health';

const problem = { id: 'uinput', area: 'input' as const, message: 'No virtual input device' };

describe('Health', () => {
  it('lists a problem raised twice only once, and tells only of changes', () => {
    const health = new Health();
    const seen = vi.fn();
    health.subscribe(seen);
    health.raise(problem);
    health.raise(problem);
    expect(health.list()).toEqual([problem]);
    expect(seen).toHaveBeenCalledTimes(1);
  });

  it('forgets a cleared problem', () => {
    const health = new Health();
    health.raise(problem);
    health.clear('uinput');
    expect(health.list()).toEqual([]);
  });
});
