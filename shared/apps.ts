export const APPS_CHANNELS = { list: 'apps:list', pick: 'apps:pick', pickPath: 'apps:pick-path' } as const;

export interface AppInfo {
  name: string;
  /** The bundle id and the bundle's path, where the system has them (macOS). */
  id?: string;
  path?: string;
  /** A data URL; absent when no icon was found. */
  icon?: string;
}

export interface AppsBridge {
  list(): Promise<AppInfo[]>;
  /** The application or program chosen in a file picker, or null when cancelled. */
  pick(): Promise<AppInfo | null>;
  /** A file's or folder's path chosen in a dialog, or null when cancelled. */
  pickPath(kind: 'file' | 'folder'): Promise<string | null>;
}
