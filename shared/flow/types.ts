import type { Change, Monitor } from './arrange';
import type { Display, Point } from './layout';

/** Flow engine contract. Screens depend only on this; engines are swappable (mock, network). */

export type DiscoveryState = 'idle' | 'searching' | 'found' | 'not-found';

export interface FlowPeer {
  id: string;
  name: string;
  /** Pinned: a certificate fingerprint was confirmed in a previous pairing. */
  paired: boolean;
  /** An authenticated session is currently open. */
  connected: boolean;
  /** The Easy-Switch host (from 0) that computer has for the mouse that is here; null until it has said. */
  host: number | null;
  /** That computer's monitors, as last heard; null until it has said. */
  screens: Display[] | null;
  /** The same, where that computer lets them be moved and turned from here. */
  monitors: Monitor[] | null;
  /** Where its desktop sits in this computer's coordinates; null until someone places it. */
  offset: Point | null;
  /** Whether the keyboard goes with the mouse to that computer; null when there is no keyboard here. */
  keyboard: 'follows' | 'stays' | null;
}

/** A mouse connected to this computer that can be sent to another. */
/** A device as this computer sees it, whether it is here now or has gone to another computer. */
export interface FlowDevice {
  id: string;
  name: string;
  /** The Easy-Switch host (from 0) this computer is. */
  host: number;
  kind: 'mouse' | 'keyboard';
  online: boolean;
  /** What a keyboard itself calls its channels, in order; null for a free or unnamed one. */
  channelNames?: (string | null)[];
}

/** What one request to move devices did. */
export interface Switched {
  error: string | null;
  /** The ids of the devices that left. */
  moved: string[];
}

export interface FlowMouse {
  /** The device's own unit id, the same on every computer. */
  id: string;
  name: string;
  /** The Easy-Switch host (from 0) this computer is. */
  host: number;
}

/** A pairing waiting for this user to confirm that both screens show the same code. */
export interface PairingPrompt {
  peerId: string;
  peerName: string;
  /** 6-digit short authentication string. */
  sas: string;
}

export interface FlowSnapshot {
  /** What this computer calls itself. */
  name: string;
  state: DiscoveryState;
  peers: FlowPeer[];
  mouse: FlowMouse | null;
  /** The keyboard this computer knows, and whether it answers here now; null when there is none. */
  keyboard: { name: string; here: boolean } | null;
  /** The computer each kind of device was last sent to, until it is heard here again. */
  away: Partial<Record<FlowDevice['kind'], string>>;
  /** Off stops crossing edges; the computers stay paired and arranged. */
  enabled: boolean;
  /** This computer's monitors. */
  screens: Display[];
  /** The same, where they can be moved and turned. */
  monitors: Monitor[] | null;
  /** A change of monitors waiting to be kept, and until when (ms since 1970). */
  arranging: { until: number } | null;
  pairing: PairingPrompt | null;
  /** Last user-visible error, e.g. certificate mismatch; cleared on the next action. */
  error: string | null;
}

/** What to change: monitors by computer ("" is this one), and where the other computers then sit. */
export interface Arrangement {
  changes: Record<string, Change[]>;
  offsets: Record<string, Point>;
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
  /** Stay reachable by paired computers, and connect to them when they appear. */
  start(): void;
  /** The devices this computer knows, now and whenever they change. */
  setDevices(devices: FlowDevice[]): void;
  /** This computer's monitors, now and whenever they change. */
  setScreens(screens: Display[]): void;
  /** Put a paired computer's desktop here, relative to this one's. */
  setLayout(peerId: string, at: Point): void;
  /** Applies an arrangement; resolves to why it could not, or null. */
  arrange(plan: Arrangement): Promise<string | null>;
  /** Keeps the change of monitors, or puts them back. */
  keepArrangement(): void;
  revertArrangement(): void;
  /** Turn crossing on or off. */
  setEnabled(on: boolean): void;
  /** Remove a pinned peer and close its session. */
  forget(peerId: string): void;
  dispose(): void;
}

/** A mouse or keyboard has three Easy-Switch channels, so Flow joins no more computers than that. */
export const MAX_COMPUTERS = 3;
/** Whether there is a channel left, with `paired` other computers beside this one. */
export const canAddComputer = (paired: number) => paired + 1 < MAX_COMPUTERS;

/** Spec 3.11: the original app searches for about a minute before showing "not found". */
export const DEFAULT_SEARCH_TIMEOUT_MS = 60_000;

export const EMPTY_SNAPSHOT: FlowSnapshot = { name: '', state: 'idle', peers: [], mouse: null, keyboard: null, away: {}, enabled: true, screens: [], monitors: null, arranging: null, pairing: null, error: null };
