/** What the parts of the network Flow engine share. */
import WebSocket from 'ws';
import { type FlowDevice, type Switched } from '../../shared/flow/types';
import { type Point } from '../../shared/flow/layout';
import { type FlowStore } from './store';
import { type Arranger } from './arranger';
import { type Monitor } from '../../shared/flow/arrange';

export interface NetworkEngineOptions {
  name: string;
  store: FlowStore;
  /** TLS/WebSocket port. 0 picks a free one (tests). Default 47800. */
  port?: number;
  discoveryPort?: number;
  discoveryTarget?: string;
  /** Set false to skip UDP (tests connect with connectTo). */
  enableDiscovery?: boolean;
  searchTimeoutMs?: number;
  pingMs?: number;
  timeoutMs?: number;
  connectTimeoutMs?: number;
  pairingTimeoutMs?: number;
  /** Sends devices here to other hosts of theirs, in the order given, stopping at the first that fails. */
  switchHosts?: (moves: { unit: string; host: number }[]) => Promise<Switched>;
  /** Told that devices are expected to arrive, so that they are looked for. */
  onExpect?: () => void;
  /** How long devices have to show up on the computer they were sent to. */
  arrivalTimeoutMs?: number;
  /** Puts this computer's pointer somewhere; resolves to why it could not, or null. */
  placePointer?: (at: Point) => Promise<string | null>;
  /** Takes over a second connection to a paired computer, for what is copied; left out, nothing is shared. */
  onShareChannel?: (peer: { id: string; name: string }, ws: WebSocket) => void;
  /** Told when the person has moved on to another computer. */
  onCrossed?: (peerId: string) => void;
  /** Told when another computer has handed the pointer over to this one. */
  onArrival?: () => void;
  /** How long a connection has to say who it is. */
  handshakeTimeoutMs?: number;
  /** How long the other computer has to say it is ready. */
  enterTimeoutMs?: number;
  /** How long before a paired computer not heard is first dialled again, and then twice as long, up to a minute. */
  redialMs?: number;
  /** How long before a port that could not be taken is tried again, and then twice as long, up to 30 s. */
  retryMs?: number;
  /** Told why Flow cannot listen, or null once it can. */
  onProblem?: (message: string | null) => void;
  /** Moves this computer's monitors; left out where it cannot. */
  arranger?: Arranger;
  /** How long a change of monitors waits to be kept. */
  keepMs?: number;
}

export type Reason = 'certificate-mismatch' | 'pairing-declined' | 'pairing-timeout' | 'pairing-mismatch' | 'timeout' | 'busy' | 'protocol' | 'outdated' | 'not-searching';

export const REASON_TEXT: Record<Reason, string> = {
  'certificate-mismatch': 'This computer\'s certificate changed. Forget it and pair again only if you trust the new device.',
  'pairing-declined': 'Pairing was declined.',
  'pairing-timeout': 'Pairing timed out.',
  'pairing-mismatch': 'The other computer does not recognise this pairing. Forget this computer on both sides and try again.',
  timeout: 'The connection to the other computer timed out.',
  busy: 'Another pairing is already in progress.',
  protocol: 'The other computer sent something unexpected.',
  outdated: 'The other computer runs an older version. Update Logi Clone on both, then pair again.',
  'not-searching': 'Press Add computer on the other computer, then try again.'
};
export const UNREACHABLE = 'Could not reach that computer. Check that it is awake, on this network and running Logi Clone.';
export const CLOSE_CODE: Record<Reason, number> = {
  'certificate-mismatch': 4003, 'pairing-declined': 4004, 'pairing-timeout': 4004, 'pairing-mismatch': 4006,
  timeout: 4005, busy: 4007, protocol: 4002, outdated: 4008, 'not-searching': 4009
};

export interface Link {
  ws: WebSocket;
  role: 'guest' | 'host';
  peerFp: string;
  nonce: string;
  peerId?: string;
  peerName?: string;
  peerNonce?: string;
  /** The dialler's promise of a nonce it has yet to send. */
  peerCommit?: string;
  /** We dialled with only a promise of ours. */
  committed?: boolean;
  /** Where an incoming connection came from. */
  address?: string;
  /** Where we dialled it, host and port. */
  target?: string;
  dialled?: { host: string; port: number };
  /** The second connection, for what is copied. */
  share?: WebSocket;
  mode?: 'known' | 'pair';
  peerReady?: boolean;
  myDecision?: boolean;
  theirDecision?: boolean;
  sas?: string;
  connected?: boolean;
  /** What it can do, as its hello or welcome says; a version without keyboard follow says nothing. */
  caps?: string[];
  /** The host that computer is, by mouse, as it says. */
  mice?: Map<string, number>;
  /** The devices it has now, by unit id, if it says. */
  has?: Map<string, FlowDevice['kind']>;
  /** Its monitors, if it lets them be moved from here. */
  monitors?: Monitor[];
  /** Waiting for it to say it has moved them. */
  arranged?: (error: string | null) => void;
  /** It asked for the change now waiting here. */
  arrangedHere?: boolean;
  /** Waiting for it to say the pointer is in place. */
  entering?: { id: number; done: (error: string | null) => void };
  /** Devices sent to it and not yet reported as there. */
  awaiting?: { units: string[]; late: ReturnType<typeof setTimeout> };
  /** What it last said it sent here: only those may it ask for back. */
  received?: { units: string[]; at: number };
  lastRx: number;
  timers: ReturnType<typeof setInterval>[];
  killTimer?: ReturnType<typeof setTimeout>;
  closeReason?: Reason;
  settle?: { resolve: () => void; reject: (e: Error) => void };
}

export const HEX32 = /^[0-9a-f]{32}$/;
export const HEX64 = /^[0-9a-f]{64}$/;
/** How long a search for computers lets a new one pair with this one. */
export const PAIR_WINDOW_MS = 5 * 60_000;
/** Incoming connections held at once, in all and from one address. */
export const MAX_INCOMING = 8;
export const MAX_FROM_ONE = 2;
/** How long a connection has to say who it is. */
export const HANDSHAKE_MS = 10_000;
export const MAX_SIGHTINGS = 256;
export const DEFAULT_CONNECT_TIMEOUT_MS = 10_000;
/** How long to wait before dialling a paired computer again. */
export const REDIAL_MS = 5000;
/** What this version can do, told to the other computer. */
export const CAPS = ['keyboard', 'arrange', 'here'];
/** Where on the same port the second connection goes. */
export const SHARE_PATH = '/share';
export const KEEP_MS = 15_000;
export const DEFAULT_ARRIVAL_MS = 6000;
/** How long after handing the devices over the other computer may ask for the keyboard back. */
export const RETURN_MS = 10_000;
