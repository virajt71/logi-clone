import { spawn } from 'node:child_process';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Backoff, supervise, type Supervised } from './supervise';

const node = (script: string) => () => spawn(process.execPath, ['-e', script], { stdio: 'ignore' });
let running: Supervised | undefined;
afterEach(() => running?.stop());

describe('Backoff', () => {
  it('doubles the delay up to the cap', () => {
    const backoff = new Backoff(1000, 4000);
    expect([1, 2, 3, 4].map(() => backoff.next(0))).toEqual([1000, 2000, 4000, 4000]);
  });

  it('starts over after a healthy run', () => {
    const backoff = new Backoff(1000, 30_000, 60_000);
    backoff.next(0);
    backoff.next(0);
    expect(backoff.next(60_000)).toBe(1000);
  });
});

describe('supervise', () => {
  it('restarts a child that exits', async () => {
    const start = vi.fn(node('process.exit(1)'));
    running = supervise(start, { onMissing: () => {}, backoff: new Backoff(10, 10) });
    await vi.waitFor(() => expect(start.mock.calls.length).toBeGreaterThanOrEqual(3), { timeout: 5000 });
  });

  it('calls onMissing once for a program that is not there, and stops', async () => {
    const start = vi.fn(() => spawn('logi-clone-no-such-program', [], { stdio: 'ignore' }));
    const onMissing = vi.fn();
    running = supervise(start, { onMissing, backoff: new Backoff(10, 10) });
    await new Promise((r) => setTimeout(r, 200));
    expect(onMissing).toHaveBeenCalledTimes(1);
    expect(start).toHaveBeenCalledTimes(1);
  });

  it('does not restart after stop()', async () => {
    const start = vi.fn(node('setInterval(() => {}, 1000)'));
    running = supervise(start, { onMissing: () => {}, backoff: new Backoff(10, 10) });
    running.stop();
    await new Promise((r) => setTimeout(r, 200));
    expect(start).toHaveBeenCalledTimes(1);
  });
});
