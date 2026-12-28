import { GLOBAL } from '../../shared/catalog/profiles';

export { GLOBAL };

/** What the application tab row needs from a store that keeps per-application settings. */
export interface AppStore {
  useApps(): string[];
  addApps(names: string[]): void;
  /** Drops the application and its settings. Returns how to put them back. */
  removeApp(app: string): () => void;
}
