import { create } from 'zustand';
import { EMPTY_SNAPSHOT, type Arrangement, type FlowSnapshot } from '../../shared/flow/types';
import { createFlowClient } from './flowClient';

export type FlowStep = 'welcome' | 'searching' | 'not-found';

interface FlowStore {
  step: FlowStep;
  snapshot: FlowSnapshot;
  connectError: string | null;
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

export const useFlow = create<FlowStore>((set) => {
  engine.subscribe((snapshot) =>
    set((s) => {
      // The engine drives searching -> not-found; the other steps are user navigation.
      if (snapshot.state === 'not-found' && s.step === 'searching') return { snapshot, step: 'not-found' };
      // Pairing ends the search by itself.
      if (snapshot.state === 'idle' && s.step === 'searching') return { snapshot, step: 'welcome' };
      return { snapshot };
    })
  );
  return {
    step: 'welcome',
    snapshot: engine.getSnapshot() ?? EMPTY_SNAPSHOT,
    connectError: null,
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
      set({ connectError: null });
      engine.connect(id).catch((e: Error) => set({ connectError: e.message }));
    },
    confirmPairing: (accept) => engine.confirmPairing(accept),
    forget: (id) => engine.forget(id),
    placePeer: (id, at) => engine.setLayout(id, at),
    arrange: (plan) => engine.arrange(plan).catch(() => 'The change could not be sent'),
    keepArrangement: () => engine.keepArrangement(),
    revertArrangement: () => engine.revertArrangement()
  };
});
