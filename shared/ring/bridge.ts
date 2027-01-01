export const RING_CHANNELS = {
  setShortcut: 'ring:set-shortcut',
  open: 'ring:open',
  close: 'ring:close',
  run: 'ring:run',
  follow: 'ring:follow',
  exportProfile: 'ring:export-profile',
  openProfile: 'ring:open-profile'
} as const;

/** Names the ring belonging to one button or key, in one application profile ('global' for none). */
export const ringLink = (device: 'mouse' | 'keyboard', input: string, profile: string) =>
  `${device}:${input}${profile === 'global' ? '' : `@${profile}`}`;

/** What became of the requested shortcut. */
export type ShortcutStatus = 'active' | 'none' | 'taken' | 'invalid' | 'unsupported';

export interface RingBridge {
  /** Also passes the current size, used the next time the ring opens. */
  setShortcut(shortcut: string, size: string): Promise<ShortcutStatus>;
  open(): Promise<void>;
  /** The applications with a ring of their own, to be watched for; none while Adapt to App is off. */
  follow(apps: string[]): Promise<void>;
  close(): Promise<void>;
  /** Performs an item. True closes the ring by itself; false means the item cannot be run. */
  run(action: string): Promise<boolean>;
  /** Asks where to save; does nothing when cancelled. */
  exportProfile(bytes: Uint8Array, fileName: string): Promise<void>;
  /** The chosen file's bytes, or null when cancelled. */
  openProfile(): Promise<Uint8Array | null>;
}

/** How much each "Size" setting scales the pop-up; Medium follows docs/reference/popup-ring.spec.json (240 px ring). */
export const RING_SCALE: Record<string, number> = { Small: 0.85, 'Medium (Default)': 1, Large: 1.2 };
/** The pop-up window at Medium size: the ring, and room around it for the chosen item's name (see layout.ts). */
export const RING_WINDOW = { width: 600, height: 400 };
