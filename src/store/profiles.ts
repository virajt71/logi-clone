/** The profile every application falls back to. */
export const GLOBAL = 'global';

/** What the application tab row needs from a store that keeps per-application settings. */
export interface AppStore {
  useApps(): string[];
  addApps(names: string[]): void;
  removeApp(app: string): void;
}
