/** The words the main process shows itself. English until the window says otherwise. */
import type { NativeWords } from '../shared/window';

const ENGLISH: NativeWords = {
  open: 'Open {name}', exit: 'Exit',
  addApp: 'Add other application', programs: 'Programs', allFiles: 'All files',
  exportProfile: 'Export selected profile', importProfile: 'Select profile file to be imported', profiles: 'Profiles'
};

let current = ENGLISH;

export const words = (): NativeWords => current;

/** Takes what the window sent, if every word is there. */
export function setWords(value: unknown): boolean {
  const sent = value as Record<string, unknown> | null;
  if (!sent || !Object.keys(ENGLISH).every((key) => typeof sent[key] === 'string' && sent[key])) return false;
  current = sent as unknown as NativeWords;
  return true;
}
