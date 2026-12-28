import { create } from 'zustand';
import { EMPTY_SNAPSHOT, type FlowSnapshot } from '../../shared/flow/types';
import { createFlowClient } from './flowClient';

export type FlowStep = 'welcome' | 'connect' | 'searching' | 'not-found';

interface FlowStore {
  step: FlowStep;
  snapshot: FlowSnapshot;
  connectError: string | null;
  setupFlow(): void;
  continueFromConnect(): void;
  tryAgain(): void;
  cancel(): void;
  connectPeer(id: string): void;
  confirmPairing(accept: boolean): void;
  forget(id: string): void;
  /** Set while the mouse is being sent. */
  sending: boolean;
  sendMouse(id: string): void;
  placePeer(id: string, at: { x: number; y: number }): void;
}

const engine = createFlowClient();

export const useFlow = create<FlowStore>((set) => {
  engine.subscribe((snapshot) =>
    set((s) => {
      // The engine drives searching -> not-found; the other steps are user navigation.
      if (snapshot.state === 'not-found' && s.step === 'searching') return { snapshot, step: 'not-found' };
      return { snapshot };
    })
  );
  return {
    step: 'welcome',
    snapshot: engine.getSnapshot() ?? EMPTY_SNAPSHOT,
    connectError: null,
    setupFlow: () => set({ step: 'connect' }),
    continueFromConnect: () => {
      set({ step: 'searching' });
      engine.startDiscovery();
    },
    tryAgain: () => {
      set({ step: 'searching' });
      engine.startDiscovery();
    },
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
    sending: false,
    sendMouse: (id) => {
      set({ sending: true, connectError: null });
      engine.sendMouse(id)
        .catch((e: Error) => e.message)
        .then((error) => set({ sending: false, connectError: error }));
    }
  };
});
