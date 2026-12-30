import { afterEach, describe, expect, it, vi } from 'vitest';
import { keepScript } from './keep-script';

let stop: (() => void) | undefined;
afterEach(() => { stop?.(); vi.useRealTimers(); });

const tick = () => vi.advanceTimersByTimeAsync(30_000);

describe('keepScript', () => {
  it('loads the script again once KWin has lost it', async () => {
    vi.useFakeTimers();
    const load = vi.fn(async () => {});
    const ask = vi.fn(async () => 'true');
    stop = keepScript('x', { wanted: () => true, load, ask });
    await tick();
    expect(load).not.toHaveBeenCalled();
    ask.mockResolvedValue('false');
    await tick();
    expect(load).toHaveBeenCalledOnce();
  });

  it('says when KWin has not answered for two minutes, and when it answers again', async () => {
    vi.useFakeTimers();
    const ask = vi.fn(async (): Promise<string> => { throw new Error('no KWin'); });
    const unreachable = vi.fn();
    const back = vi.fn();
    stop = keepScript('x', { wanted: () => true, load: async () => {}, ask, unreachable, back });
    for (let i = 0; i < 3; i++) await tick();
    expect(unreachable).not.toHaveBeenCalled();
    await tick();
    expect(unreachable).toHaveBeenCalledOnce();
    ask.mockResolvedValue('true');
    await tick();
    expect(back).toHaveBeenCalledOnce();
  });

  it('asks nothing while the script is not wanted, or after stopping', async () => {
    vi.useFakeTimers();
    let wanted = false;
    const ask = vi.fn(async () => 'true');
    stop = keepScript('x', { wanted: () => wanted, load: async () => {}, ask });
    await tick();
    wanted = true;
    stop();
    await tick();
    expect(ask).not.toHaveBeenCalled();
  });
});
