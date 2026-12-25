export const DEVICE_CHANNELS = { apply: 'device:apply', list: 'device:list' } as const;

/** One assignment as the app saves it. */
export interface SavedAssignment {
  action: string;
  preset?: string;
  custom?: string[];
  shortcut?: string;
}

/** The saved settings the device backend acts on. A missing part was never changed by the user. */
export type SavedProfile = Pick<SavedSettings, 'pointScroll' | 'buttons'>;

export interface SavedSettings {
  /** The global Point and Scroll profile, holding only the values that were set. */
  pointScroll?: {
    scrollDirection?: 'Inverted' | 'Standard';
    smartShift?: boolean;
    sensitivity?: number;
    scrollMode?: 'Free spin' | 'Ratchet';
    thumbDirection?: 'Default' | 'Inverted';
    pointerSpeed?: number;
  };
  /** The global button profile, by control id. */
  buttons?: Partial<Record<string, SavedAssignment>>;
  backlight?: { on: boolean; pattern: string };
  /** Application profiles, by the name the application is listed by. */
  apps?: Record<string, SavedProfile>;
}

export interface ConnectedDevice {
  name: string;
  kind: 'mouse' | 'keyboard';
  battery: { percentage: number; status: string } | null;
}

export interface DeviceBridge {
  apply(settings: SavedSettings): Promise<void>;
  /** Logitech devices the helper currently sees. */
  list(): Promise<ConnectedDevice[]>;
}
