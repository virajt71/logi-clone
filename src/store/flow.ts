import { create } from 'zustand';
import { EMPTY_SNAPSHOT, type Arrangement, type FlowSnapshot } from '../../shared/flow/types';
import { createFlowClient } from './flowClient';

export type FlowStep = 'welcome' | 'searching' | 'not-found';

interface FlowStore {
  step: FlowStep;
  snapshot: FlowSnapshot;
  connectError: string | null;
  /** The computer that error is about. */
  failedPeer: string | null;
  /** Look for computers to add; also tries again after finding none. */
  search(): void;
  setEnabled(on: boolean): void;
  cancel(): void;
  connectPeer(id: string): void;
  confirmPairing(accept: boolean): void;
  forget(id: string): void;
  placePeer(id: string, at: { x: number; y: number }): void;
  arrange(plan: Arrangement): Promise<string | null>;
  keepArrangement(): void;
  revertArrangement(): void;
}

const engine = createFlowClient();

const connected = (snapshot: FlowSnapshot, id: string) => snapshot.peers.some((p) => p.id === id && p.connected);

export const useFlow = create<FlowStore>((set, get) => {
  engine.subscribe((snapshot) =>
    set((s) => {
      // What went wrong before is no news once that computer is connected.
      if (s.failedPeer && connected(snapshot, s.failedPeer)) s = { ...s, connectError: null, failedPeer: null };
      const next = { snapshot, connectError: s.connectError, failedPeer: s.failedPeer };
      // The engine drives searching -> not-found; the other steps are user navigation.
      if (snapshot.state === 'not-found' && s.step === 'searching') return { ...next, step: 'not-found' };
      // Pairing ends the search by itself.
      if (snapshot.state === 'idle' && s.step === 'searching') return { ...next, step: 'welcome' };
      return next;
    })
  );
  return {
    step: 'welcome',
    snapshot: engine.getSnapshot() ?? EMPTY_SNAPSHOT,
    connectError: null,
    failedPeer: null,
    search: () => {
      set({ step: 'searching', connectError: null });
      engine.startDiscovery();
    },
    setEnabled: (on) => engine.setEnabled(on),
    // Spec 3.11: cancel returns to the welcome screen.
    cancel: () => {
      engine.cancelDiscovery();
      set({ step: 'welcome', connectError: null });
    },
    connectPeer: (id) => {
      set({ connectError: null, failedPeer: null });
      // Electron puts its own wording in front of what the engine said.
      engine.connect(id).catch((e: Error) => {
        // It may have found its own way through while this attempt was still waiting.
        if (connected(get().snapshot, id)) return;
        set({ connectError: e.message.replace(/^Error invoking remote method '[^']*': (Error: )?/, ''), failedPeer: id });
      });
    },
    confirmPairing: (accept) => engine.confirmPairing(accept),
    forget: (id) => engine.forget(id),
    placePeer: (id, at) => engine.setLayout(id, at),
    arrange: (plan) => engine.arrange(plan).catch(() => 'The change could not be sent'),
    keepArrangement: () => engine.keepArrangement(),
    revertArrangement: () => engine.revertArrangement()
  };
});
