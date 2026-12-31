export const WINDOW_CHANNELS = { minimize: 'window:minimize', close: 'window:close', conflict: 'window:conflict', quitConflict: 'window:quit-conflict', autostart: 'window:autostart', setAutostart: 'window:set-autostart', words: 'window:words', systemLayout: 'window:system-layout' } as const;

/** What the main process shows itself (tray menu, file dialogs), in the window's language. `{name}` is filled in there. */
export interface NativeWords {
  open: string; exit: string;
  addApp: string; programs: string; allFiles: string;
  exportProfile: string; importProfile: string; profiles: string;
}

export interface WindowBridge {
  minimize(): Promise<void>;
  close(): Promise<void>;
  /** Whether another program that controls the devices is running (Logi Options+, on Windows). */
  conflict(): Promise<boolean>;
  /** Ends that program and writes the settings to the devices again. False if it is still running. */
  quitConflict(): Promise<boolean>;
  /** Whether the app starts in the background at sign-in; null for a copy that is not installed. */
  autostart(): Promise<boolean | null>;
  setAutostart(on: boolean): Promise<boolean | null>;
  setWords(words: NativeWords): Promise<void>;
  /** The computer's keyboard layout as an XKB id such as `de` or `us(intl)`; null when unknown. */
  systemLayout(): Promise<string | null>;
}

/** The spec's default size (section 1), converted from its units (100 u is about 102 CSS px). */
export const WINDOW_SIZE = { width: 1218, height: 692 } as const;
