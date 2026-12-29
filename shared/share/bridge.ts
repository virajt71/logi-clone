import type { ShareSettings, ShareSnapshot } from './types';

/** What the preload script exposes to the renderer as window.shareBridge. */
export interface ShareBridge {
  apply(settings: ShareSettings): Promise<void>;
  getSnapshot(): Promise<ShareSnapshot>;
  cancel(id: string): Promise<void>;
  /** Puts what is waiting on the clipboard. */
  take(): Promise<void>;
  onSnapshot(listener: (s: ShareSnapshot) => void): () => void;
}

export const SHARE_CHANNELS = {
  apply: 'share:apply',
  getSnapshot: 'share:get-snapshot',
  cancel: 'share:cancel',
  take: 'share:take',
  snapshot: 'share:snapshot'
} as const;
