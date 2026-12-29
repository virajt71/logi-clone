/** What each system's clipboard has to offer; no system's own formats go further than its implementation. */

export type Clip =
  | { kind: 'text'; text: string }
  | { kind: 'image'; png: Buffer }
  /** Files and folders on this computer, by their full paths. */
  | { kind: 'files'; paths: string[] };

export interface Clipboard {
  /**
   * Tells what is copied from now on. A copy its program marks as secret is told only as null, so that it is
   * never read. Returns how to stop.
   */
  watch(onCopy: (clip: Clip | null) => void): () => void;
  write(clip: Clip): Promise<void>;
  /** Why this computer cannot share, or null. */
  problem(): Promise<string | null>;
}
