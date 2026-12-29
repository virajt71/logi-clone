/** Sharing what is copied between computers: what the window chooses and what it is told. */

export interface ShareSettings {
  on: boolean;
  text: boolean;
  images: boolean;
  files: boolean;
  /** Nothing is sent or taken until this time (ms since 1970); 0 when not paused. */
  pausedUntil: number;
}

export const SHARE_DEFAULTS: ShareSettings = { on: true, text: true, images: true, files: true, pausedUntil: 0 };

export interface Transfer {
  id: string;
  /** The first file or folder, or "" for text and pictures. */
  name: string;
  peer: string;
  incoming: boolean;
  done: number;
  total: number;
}

export interface ShareSnapshot {
  /** Why nothing can be shared on this computer, or null. */
  problem: string | null;
  /** Files and folders on their way. */
  transfers: Transfer[];
  /** Something received and not put on the clipboard, as that was changed meanwhile. */
  ready: { from: string } | null;
  /** The last thing worth saying, numbered so that it is said once. */
  notice: { id: number; kind: 'received' | 'failed'; from: string; detail: string } | null;
}

export const EMPTY_SHARE: ShareSnapshot = { problem: null, transfers: [], ready: null, notice: null };
