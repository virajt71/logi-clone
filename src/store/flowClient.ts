import { MockFlowEngine } from '../../shared/flow/mock';
import { EMPTY_SNAPSHOT, type FlowEngine, type FlowListener, type FlowSnapshot } from '../../shared/flow/types';

/** Uses the Electron bridge when present; falls back to an in-page mock so `vite` alone works in a browser. */
export function createFlowClient(): FlowEngine {
  const bridge = typeof window === 'undefined' ? undefined : window.flowBridge;
  if (!bridge) return new MockFlowEngine();

  let snapshot: FlowSnapshot = EMPTY_SNAPSHOT;
  const listeners = new Set<FlowListener>();
  const push = (s: FlowSnapshot) => {
    snapshot = s;
    listeners.forEach((l) => l(s));
  };
  const off = bridge.onSnapshot(push);
  void bridge.getSnapshot().then(push);

  return {
    getSnapshot: () => snapshot,
    subscribe: (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    startDiscovery: () => void bridge.startDiscovery(),
    cancelDiscovery: () => void bridge.cancelDiscovery(),
    connect: (id) => bridge.connect(id),
    confirmPairing: (accept) => void bridge.confirmPairing(accept),
    forget: (id) => void bridge.forget(id),
    // The main process keeps the mouse list and stays reachable by itself.
    start: () => {},
    setDevices: () => {},
    setScreens: () => {},
    setLayout: (id, at) => void bridge.setLayout(id, at),
    arrange: (plan) => bridge.arrange(plan),
    keepArrangement: () => void bridge.keepArrangement(),
    revertArrangement: () => void bridge.revertArrangement(),
    setEnabled: (on) => void bridge.setEnabled(on),
    dispose: () => {
      off();
      listeners.clear();
    }
  };
}
