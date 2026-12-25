export const WINDOW_CHANNELS = { minimize: 'window:minimize', close: 'window:close' } as const;

export interface WindowBridge {
  minimize(): Promise<void>;
  close(): Promise<void>;
}

/** The spec's default size (section 1), converted from its units (100 u is about 102 CSS px). */
export const WINDOW_SIZE = { width: 1218, height: 692 } as const;
