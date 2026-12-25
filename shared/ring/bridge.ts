export const RING_CHANNELS = {
  setShortcut: 'ring:set-shortcut',
  open: 'ring:open',
  close: 'ring:close'
} as const;

/** What became of the requested shortcut. */
export type ShortcutStatus = 'active' | 'none' | 'taken' | 'invalid' | 'unsupported';

export interface RingBridge {
  /** Also passes the current size, used the next time the ring opens. */
  setShortcut(shortcut: string, size: string): Promise<ShortcutStatus>;
  open(): Promise<void>;
  close(): Promise<void>;
}

/** Window size in px for each "Size" setting; Medium follows popup-ring.spec.json (240 px ring). */
export const RING_SCALE: Record<string, number> = { Small: 0.85, 'Medium (Default)': 1, Large: 1.2 };
export const RING_WINDOW = 280;
