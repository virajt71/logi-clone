import { describe, expect, it, vi } from 'vitest';
import { EMPTY_SNAPSHOT, type FlowSnapshot } from '../../shared/flow/types';

const peer = (connected: boolean) => ({ ...EMPTY_SNAPSHOT, peers: [{ id: 'p', name: 'PC', paired: true, connected }] }) as FlowSnapshot;

describe('a connection error', () => {
  it('goes away once that computer is connected, and does not come back late', async () => {
    let push: (s: FlowSnapshot) => void = () => {};
    let fail: (e: Error) => void = () => {};
    vi.stubGlobal('window', {
      flowBridge: {
        onSnapshot: (l: typeof push) => { push = l; return () => {}; },
        getSnapshot: () => Promise.resolve(EMPTY_SNAPSHOT),
        connect: () => new Promise<void>((_, reject) => { fail = reject; })
      }
    });
    const { useFlow } = await import('./flow');
    const attempt = async () => {
      useFlow.getState().connectPeer('p');
      fail(new Error("Error invoking remote method 'flow:connect': Error: Could not reach that computer."));
      await new Promise((r) => setTimeout(r));
    };
    push(peer(false));
    await attempt();
    expect(useFlow.getState().connectError).toBe('Could not reach that computer.');
    push(peer(true));
    expect(useFlow.getState().connectError).toBeNull();
    await attempt();
    expect(useFlow.getState().connectError).toBeNull();
    vi.unstubAllGlobals();
  });
});
