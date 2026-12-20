import { MockFlowEngine } from '../../shared/flow/mock';
import type { FlowEngine, FlowListener, FlowSnapshot } from '../../shared/flow/types';

/** Uses the Electron bridge when present; falls back to an in-page mock so `vite` alone works in a browser. */
export function createFlowClient(): FlowEngine {
  const bridge = window.flowBridge;
  if (!bridge) return new MockFlowEngine();

  let snapshot: FlowSnapshot = { state: 'idle', peers: [] };
  const listeners = new Set<FlowListener>();
  const off = bridge.onSnapshot((s) => {
    snapshot = s;
    listeners.forEach((l) => l(s));
  });
  void bridge.getSnapshot().then((s) => {
    snapshot = s;
    listeners.forEach((l) => l(s));
  });

  return {
    getSnapshot: () => snapshot,
    subscribe: (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    startDiscovery: () => void bridge.startDiscovery(),
    cancelDiscovery: () => void bridge.cancelDiscovery(),
    pair: (id, code) => bridge.pair(id, code),
    dispose: () => {
      off();
      listeners.clear();
    }
  };
}
