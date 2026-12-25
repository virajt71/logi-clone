export const APPS_CHANNELS = { list: 'apps:list', pick: 'apps:pick' } as const;

export interface AppInfo {
  name: string;
  /** A data URL; absent when no icon was found. */
  icon?: string;
}

export interface AppsBridge {
  list(): Promise<AppInfo[]>;
  /** The application or program chosen in a file picker, or null when cancelled. */
  pick(): Promise<AppInfo | null>;
}
