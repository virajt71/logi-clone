/** Labels that used to be Windows-only. Choices saved under the old names are renamed when loaded. */
const RENAMED: Record<string, string> = {
  'Action center': 'Notifications',
  'This PC': 'Home folder',
  'Windows Copilot': 'Do nothing',
  'Screen snip': 'Screenshot area',
  'Windows management': 'Window management',
  'Windows/Start key': 'Super (Meta) key',
  'Lock Workstation': 'Lock Screen',
  'Logi Options+': 'Tactile',
  // This app's own name before it was renamed.
  'Logi Clone': 'Tactile'
};

export function renameSaved<T>(value: T): T {
  if (typeof value === 'string') return (RENAMED[value] ?? value) as T;
  if (Array.isArray(value)) return value.map(renameSaved) as T;
  if (value && typeof value === 'object') {
    return Object.fromEntries(Object.entries(value).map(([k, v]) => [k, renameSaved(v)])) as T;
  }
  return value;
}

/** Spread into a zustand persist config. */
export const linuxNames = <S>() => ({ version: 1, migrate: (saved: unknown) => renameSaved(saved) as S });
