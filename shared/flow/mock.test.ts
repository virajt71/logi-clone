import { afterEach, describe, expect, it, vi } from 'vitest';
import { MockFlowEngine } from './mock';

afterEach(() => vi.useRealTimers());

describe('MockFlowEngine', () => {
  it('searches then reports not-found after the timeout', () => {
    vi.useFakeTimers();
    const e = new MockFlowEngine(1000);
    const seen: string[] = [];
    e.subscribe((s) => seen.push(s.state));
    e.startDiscovery();
    expect(e.getSnapshot().state).toBe('searching');
    vi.advanceTimersByTime(999);
    expect(e.getSnapshot().state).toBe('searching');
    vi.advanceTimersByTime(1);
    expect(seen).toEqual(['searching', 'not-found']);
  });

  it('cancel returns to idle and stops the timeout', () => {
    vi.useFakeTimers();
    const e = new MockFlowEngine(1000);
    e.startDiscovery();
    e.cancelDiscovery();
    vi.advanceTimersByTime(5000);
    expect(e.getSnapshot().state).toBe('idle');
  });

  it('restarting resets the timeout', () => {
    vi.useFakeTimers();
    const e = new MockFlowEngine(1000);
    e.startDiscovery();
    vi.advanceTimersByTime(900);
    e.startDiscovery();
    vi.advanceTimersByTime(900);
    expect(e.getSnapshot().state).toBe('searching');
  });

  it('connect rejects', async () => {
    await expect(new MockFlowEngine().connect()).rejects.toThrow();
  });
});
