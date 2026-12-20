/** Flow engine contract. Screens depend only on this; engines are swappable (mock, network). */

export type DiscoveryState = 'idle' | 'searching' | 'found' | 'not-found';

export interface FlowPeer {
  id: string;
  name: string;
  /** Pinned: a certificate fingerprint was confirmed in a previous pairing. */
  paired: boolean;
  /** An authenticated session is currently open. */
  connected: boolean;
}

/** A pairing waiting for this user to confirm that both screens show the same code. */
export interface PairingPrompt {
  peerId: string;
  peerName: string;
  /** 6-digit short authentication string. */
  sas: string;
}

export interface FlowSnapshot {
  state: DiscoveryState;
  peers: FlowPeer[];
  pairing: PairingPrompt | null;
  /** Last user-visible error, e.g. certificate mismatch; cleared on the next action. */
  error: string | null;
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
  /** Open a session to a discovered peer (pairs first if it is not pinned yet). */
  connect(peerId: string): Promise<void>;
  /** Answer the current pairing prompt: true if the codes match on both screens. */
  confirmPairing(accept: boolean): void;
  /** Remove a pinned peer and close its session. */
  forget(peerId: string): void;
  dispose(): void;
}

/** Spec 3.11: the original app searches for about a minute before showing "not found". */
export const DEFAULT_SEARCH_TIMEOUT_MS = 60_000;

export const EMPTY_SNAPSHOT: FlowSnapshot = { state: 'idle', peers: [], pairing: null, error: null };
