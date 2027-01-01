import { afterEach, describe, expect, it, vi } from 'vitest';
import { MacFocusWatcher, parseBundleId } from './focus';

describe('the application in front on macOS', () => {
  afterEach(() => vi.useRealTimers());

  it('is read from what lsappinfo prints', () => {
    expect(parseBundleId('"CFBundleIdentifier"="com.apple.Safari"\n')).toBe('com.apple.Safari');
    expect(parseBundleId('"CFBundleIdentifier"=[ NULL ]')).toBeNull();
  });

  it('is told only when it changes, until stopped', async () => {
    vi.useFakeTimers();
    const told: string[][] = [];
    let front: string | null = 'a';
    const watcher = new MacFocusWatcher((ids) => told.push(ids), async () => front);
    watcher.start();
    watcher.start();
    await vi.advanceTimersByTimeAsync(1100);
    front = null;
    await vi.advanceTimersByTimeAsync(600);
    front = 'b';
    await vi.advanceTimersByTimeAsync(600);
    watcher.stop();
    front = 'c';
    await vi.advanceTimersByTimeAsync(2000);
    expect(told).toEqual([['a'], ['b']]);
  });
});
