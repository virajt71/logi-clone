export const WINDOW_CHANNELS = { minimize: 'window:minimize', close: 'window:close' } as const;

export interface WindowBridge {
  minimize(): Promise<void>;
  close(): Promise<void>;
}

/** Spec section 1 and Step 4, converted from its units (100 u is about 102 CSS px). */
export const WINDOW_SIZE = { width: 1218, height: 692, minWidth: 963, minHeight: 551 } as const;
