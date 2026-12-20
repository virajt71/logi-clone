import { create } from 'zustand';
import type { FlowSnapshot } from '../../shared/flow/types';
import { createFlowClient } from './flowClient';

export type FlowStep = 'welcome' | 'connect' | 'searching' | 'not-found';

interface FlowStore {
  step: FlowStep;
  snapshot: FlowSnapshot;
  setupFlow(): void;
  continueFromConnect(): void;
  tryAgain(): void;
  cancel(): void;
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
    snapshot: engine.getSnapshot(),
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
      set({ step: 'welcome' });
    }
  };
});
