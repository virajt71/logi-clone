import type { SpotlightSettings } from './spotlight';

export const DEVICE_CHANNELS = {
  apply: 'device:apply',
  list: 'device:list',
  backlight: 'device:backlight',
  refresh: 'device:refresh',
  disabledKeys: 'device:disabled-keys',
  keyboardOption: 'device:keyboard-option',
  remove: 'device:remove',
  resetMouse: 'device:reset-mouse',
  unavailable: 'device:unavailable',
  receivers: 'device:receivers',
  receiversChanged: 'device:receivers-changed',
  pair: 'device:pair',
  cancelPairing: 'device:pair-cancel',
  pairing: 'device:pairing',
  bluetooth: 'device:bluetooth',
  changed: 'device:changed'
} as const;

/** One assignment as the app saves it. */
export interface SavedAssignment {
  action: string;
  preset?: string;
  custom?: string[];
  customShortcuts?: (string | null)[];
  shortcut?: string;
  /** What an Open action opens: a bundle id, a path or an address. macOS only. */
  target?: string;
}

/** The saved settings the device backend acts on. A missing part was never changed by the user. */
export type SavedProfile = Pick<SavedSettings, 'pointScroll' | 'buttons' | 'keys'>;

export interface SavedSettings {
  /** The global Point and Scroll profile, holding only the values that were set. */
  pointScroll?: {
    scrollDirection?: 'Inverted' | 'Standard';
    smartShift?: boolean;
    sensitivity?: number;
    scrollMode?: 'Free spin' | 'Ratchet';
    thumbDirection?: 'Default' | 'Inverted';
    pointerSpeed?: number;
    wheelSpeed?: number;
    acceleration?: boolean;
    smoothScrolling?: boolean;
    thumbSpeed?: number;
  };
  /** The global button profile, by control id. */
  buttons?: Partial<Record<string, SavedAssignment>>;
  /** The global keyboard profile, by key id. */
  keys?: Partial<Record<string, SavedAssignment>>;
  /** Keys switched off in the keyboard, by the names the Settings page lists. */
  disabledKeys?: string[];
  /** How the pointer effect looks. */
  spotlight?: SpotlightSettings;
  /** Application profiles, by the name the application is listed by. */
  apps?: Record<string, SavedProfile>;
}

/** The backlight as the keyboard reports it. */
export interface KeyboardBacklight {
  on: boolean;
  /** Brightness follows the light sensor. */
  auto: boolean;
  level: number;
  /** How many levels there are, counting from 0. */
  levels: number;
  /** Seconds. */
  duration: number;
  batterySaving: boolean;
  effect: number;
  effects: number[];
  autoSupported: boolean;
  manualSupported: boolean;
  batterySavingSupported: boolean;
}

/** A change to the backlight; what is absent stays as it is. */
export type BacklightPatch = Partial<Pick<KeyboardBacklight, 'on' | 'auto' | 'level' | 'duration' | 'batterySaving' | 'effect'>>;

export interface KeyboardHost {
  paired: boolean;
  /** null when the channel is free, or when the keyboard does not give the name. */
  name: string | null;
  connection: string | null;
  active: boolean;
}

/** What could not be read is null. */
export interface KeyboardState {
  serial: string | null;
  backlight: KeyboardBacklight | null;
  hosts: KeyboardHost[] | null;
  remappable: string[];
  /** Ids of the keys this keyboard can switch off, and of those it has off; null when not read. */
  disableable: string[];
  disabled: string[] | null;
  /** Both are kept by the keyboard itself; null or absent when it does not say. */
  standardFKeys?: boolean | null;
  osLayout?: boolean | null;
}

/** A change to one of those; what is absent stays. */
export interface KeyboardOption {
  standardFKeys?: boolean;
  osLayout?: boolean;
}

export type DeviceConnection = 'bolt' | 'unifying' | 'receiver' | 'bluetooth' | 'usb';

export interface DeviceBattery {
  /** null when the device reports no percentage. */
  percentage: number | null;
  level: 'critical' | 'low' | 'good' | 'full' | null;
  status: string;
}

export interface ConnectedDevice {
  /** Which Easy-Switch host this computer is, from 0, for a device that can be sent to another. */
  host?: { current: number; count: number } | null;
  /** The device's own unit id, the same however it is reached. */
  id: string;
  /** The way it is paired or plugged in, null when it cannot be told. In use only while `online`. */
  connection: DeviceConnection | null;
  /** False while a receiver lists the device but cannot reach it. */
  online: boolean;
  name: string;
  kind: 'mouse' | 'keyboard';
  battery: DeviceBattery | null;
  keyboard?: KeyboardState | null;
}

export type ReceiverKind = 'bolt' | 'unifying';

/** A receiver plugged into this computer, whether or not anything is paired to it. */
export interface Receiver {
  id: string;
  kind: ReceiverKind;
  /** False when this user may not open it. */
  accessible: boolean;
}

/** How far a pairing has got. The last four states end it. */
export type Pairing =
  | { state: 'searching' }
  | { state: 'found'; name: string }
  /** To be typed on a keyboard, or for a mouse clicked as `clicks` and then both buttons together. */
  | { state: 'passkey'; name: string; passkey: string; clicks: ('left' | 'right')[] | null }
  | { state: 'success'; name: string; kind: 'mouse' | 'keyboard' | null }
  | { state: 'timeout' }
  /** Nothing new was paired: this one, already listed by the receiver, connected while it was open. */
  | { state: 'existing'; name: string }
  | { state: 'failed'; error: string }
  | { state: 'cancelled' };

export interface DeviceBridge {
  /** The actions the pickers offer that cannot be done on this system. */
  unavailableActions(): Promise<string[]>;
  receivers(): Promise<Receiver[]>;
  onReceivers(listener: (receivers: Receiver[]) => void): () => void;
  /** Opens pairing on a receiver. Resolves to why it could not start, else null; progress comes through `onPairing`. */
  pair(receiver: string): Promise<string | null>;
  cancelPairing(): Promise<void>;
  onPairing(listener: (pairing: Pairing) => void): () => void;
  /** Opens the system's own Bluetooth manager. Resolves to why it could not, else null. */
  openBluetooth(): Promise<string | null>;
  apply(settings: SavedSettings): Promise<void>;
  /** Logitech devices the helper currently sees. */
  list(): Promise<ConnectedDevice[]>;
  /** Resolves to why it failed, or null once the keyboard reports the change. */
  setBacklight(patch: BacklightPatch): Promise<string | null>;
  /** Switches off these keys, by the names the Settings page lists. Resolves like `setBacklight`. */
  setDisabledKeys(names: string[]): Promise<string | null>;
  setKeyboardOption(option: KeyboardOption): Promise<string | null>;
  /** Asks the keyboard again, its channels only if wanted; the answer arrives through `onChange`. */
  refresh(hosts?: boolean): Promise<void>;
  /** Unpairs a device from its receiver. Resolves to why it failed, or null once the receiver no longer lists it. */
  remove(id: string): Promise<string | null>;
  /** Writes the default pointer speed and wheel behaviour to a mouse and gives its buttons back. Resolves to what failed, or null. */
  resetMouse(id: string): Promise<string | null>;
  onChange(listener: (devices: ConnectedDevice[]) => void): () => void;
}
