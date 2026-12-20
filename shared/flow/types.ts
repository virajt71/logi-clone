/** Flow engine contract. Screens depend only on this; engines are swappable (mock, TwinDesk-style protocol). */

export type DiscoveryState = 'idle' | 'searching' | 'found' | 'not-found';

export interface FlowPeer {
  id: string;
  name: string;
  /** True once paired and certificate-pinned. */
  paired: boolean;
}

export interface FlowSnapshot {
  state: DiscoveryState;
  peers: FlowPeer[];
}

export type FlowListener = (snapshot: FlowSnapshot) => void;

export interface FlowEngine {
  getSnapshot(): FlowSnapshot;
  /** Subscribe to snapshot changes. Returns an unsubscribe function. */
  subscribe(listener: FlowListener): () => void;
  /** Begin looking for other computers. */
  startDiscovery(): void;
  /** Stop looking and return to idle. */
  cancelDiscovery(): void;
  /** Pair with a peer using a code shown on the other computer. Rejects on failure. */
  pair(peerId: string, code: string): Promise<void>;
  dispose(): void;
}

/** Spec 3.11: the original app searches for about a minute before showing "not found". */
export const DEFAULT_SEARCH_TIMEOUT_MS = 60_000;
