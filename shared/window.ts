export const WINDOW_CHANNELS = { minimize: 'window:minimize', close: 'window:close', conflict: 'window:conflict', quitConflict: 'window:quit-conflict' } as const;

export interface WindowBridge {
  minimize(): Promise<void>;
  close(): Promise<void>;
  /** Whether another program that controls the devices is running (Logi Options+, on Windows). */
  conflict(): Promise<boolean>;
  /** Ends that program and writes the settings to the devices again. False if it is still running. */
  quitConflict(): Promise<boolean>;
}

/** The spec's default size (section 1), converted from its units (100 u is about 102 CSS px). */
export const WINDOW_SIZE = { width: 1218, height: 692 } as const;
