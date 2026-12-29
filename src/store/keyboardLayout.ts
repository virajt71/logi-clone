/** Which layout's characters the drawing of the keyboard shows. It does not change what the keyboard types. */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import layouts from '../data/layouts.json';
import { localSettings } from './storage';

export type Shape = 'auto' | 'ansi' | 'iso';

/** Id, the system's own name for it, and what the 48 printing keys show, row by row. */
export const LAYOUTS = layouts as [id: string, name: string, keys: string[]][];
const BY_ID = new Map(LAYOUTS.map((l) => [l[0], l]));

/** Countries whose keyboards have the US shape; the rest have the tall Enter and one key more. */
const ANSI = new Set(['us', 'au', 'nz', 'in', 'cn', 'kr', 'th', 'za', 'ng', 'gh', 'cm', 'ph', 'ara']);

export const useKeyboardLayout = create<{ id: string; shape: Shape }>()(
  persist(() => ({ id: 'us', shape: 'auto' as Shape }), { name: 'keyboard-layout', storage: localSettings<{ id: string; shape: Shape }>() }));

export const layoutName = (id: string) => (BY_ID.get(id) ?? BY_ID.get('us')!)[1];

export const isIso = (id: string, shape: Shape) => (shape === 'auto' ? !ANSI.has(id.split('(')[0]!) : shape === 'iso');

/** The characters to print; null for the US layout, which the drawing already carries. */
export const legendsOf = (id: string): string[] | null => (id === 'us' ? null : BY_ID.get(id)?.[2] ?? null);

/** The layouts themselves until something is typed, then variants too. */
export function findLayouts(query: string): [id: string, name: string][] {
  const q = query.trim().toLowerCase();
  const found = LAYOUTS.filter(([id, name]) => (q ? name.toLowerCase().includes(q) || id.toLowerCase().includes(q) : !id.includes('(')));
  return found.map(([id, name]): [string, string] => [id, name]).sort((a, b) => a[1].localeCompare(b[1])).slice(0, q ? 80 : undefined);
}
