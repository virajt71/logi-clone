import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { DEFAULT_SLOTS, SLOT_COUNT } from '../../shared/catalog/ring';
import { renameSaved } from './linuxNames';
import type { Place } from './ringReturn';
import { localSettings } from './storage';

export type Slots = (string | null)[];

export interface RingProfile {
  id: string;
  name: string;
  /** null for general profiles. */
  app: string | null;
  /** Set on the ring belonging to one button or key (see ringLinks.ts). */
  link?: string;
  /** The user chose the name, so it is never rewritten. */
  renamed?: boolean;
  slots: Slots;
}

export interface RingState {
  profiles: RingProfile[];
  /** Active profile id per tab; the general tab is ''. */
  active: Record<string, string>;
  adaptToApp: boolean;
  size: 'Small' | 'Medium (Default)' | 'Large';
  shortcut: string;
}

export const INITIAL: RingState = {
  profiles: [{ id: 'default', name: 'Default General Profile', app: null, slots: [...DEFAULT_SLOTS] }],
  active: { '': 'default' },
  adaptToApp: true,
  size: 'Medium (Default)',
  shortcut: ''
};

/** Old names are renamed, and once, a default ring with nothing on it is filled again. */
const upgrade = (saved: unknown): RingState => {
  const state = renameSaved(saved) as RingState;
  return {
    ...state,
    profiles: state.profiles.map((p) => (p.id === 'default' && p.slots.every((a) => !a) ? { ...p, slots: [...DEFAULT_SLOTS] } : p))
  };
};

export const useRing = create<RingState>()(persist(() => INITIAL, { name: 'actions-ring', version: 3, migrate: (saved, from) => (from < 2 ? upgrade(saved) : renameSaved(saved) as RingState), storage: localSettings<RingState>() }));

/** Which ring is being looked at, for this session. */
/** `from` is where the editor was opened from, and `back` that place while it is being returned to. */
export const useRingView = create<{ tab: string; editing: boolean; from: Place | null; back: Place | null }>()(
  () => ({ tab: '', editing: false, from: null, back: null }));

/** Slot edits only; kept for this session. */
interface Edit { id: string; before: Slots; after: Slots }
export const useHistory = create<{ past: Edit[]; future: Edit[] }>()(() => ({ past: [], future: [] }));

/** The editor tab a profile is listed under: '' for general, an application's name, or its own for a linked ring. */
export const tabOf = (p: RingProfile) => (p.link ? `link:${p.link}` : p.app ?? '');

export const profileOf = (s: RingState, tab: string) =>
  s.profiles.find((p) => p.id === s.active[tab] && tabOf(p) === tab) ?? s.profiles.find((p) => tabOf(p) === tab);

/**
 * The ring to open: the one for what was pressed, else the general one. With Adapt to App on, a ring made for the
 * application in front comes before either, but not before one made for that button in that application.
 */
export function ringToShow(s: RingState, link: string | null, app: string | null): RingProfile | undefined {
  const linked = link ? s.profiles.find((p) => p.link === link) : undefined;
  if (linked && link!.includes('@')) return linked;
  return (s.adaptToApp && app ? profileOf(s, app) : undefined) ?? linked ?? profileOf(s, '');
}

const writeSlots = (id: string, slots: Slots) =>
  useRing.setState((s) => ({ profiles: s.profiles.map((p) => (p.id === id ? { ...p, slots } : p)) }));

function edit(id: string, change: (slots: Slots) => void): void {
  const before = useRing.getState().profiles.find((p) => p.id === id)?.slots;
  if (!before) return;
  const after = [...before];
  change(after);
  if (after.every((a, i) => a === before[i])) return;
  writeSlots(id, after);
  useHistory.setState((h) => ({ past: [...h.past, { id, before, after }], future: [] }));
}

export const setSlot = (id: string, index: number, action: string | null) => edit(id, (slots) => { slots[index] = action; });

/** The ring's actions, its size, shortcut and Adapt to App as they were to begin with. */
export function restoreRing(id: string): void {
  edit(id, (slots) => { slots.splice(0, slots.length, ...DEFAULT_SLOTS); });
  useRing.setState({ size: INITIAL.size, shortcut: INITIAL.shortcut, adaptToApp: INITIAL.adaptToApp });
}

/** Dragging a filled slot works only onto an empty one (spec 4.4). */
export const moveSlot = (id: string, from: number, to: number) =>
  edit(id, (slots) => {
    if (slots[from] && !slots[to]) { slots[to] = slots[from]!; slots[from] = null; }
  });

export function undo(): void {
  const { past, future } = useHistory.getState();
  const last = past.at(-1);
  if (!last) return;
  writeSlots(last.id, last.before);
  useHistory.setState({ past: past.slice(0, -1), future: [...future, last] });
}

export function redo(): void {
  const { past, future } = useHistory.getState();
  const next = future.at(-1);
  if (!next) return;
  writeSlots(next.id, next.after);
  useHistory.setState({ past: [...past, next], future: future.slice(0, -1) });
}

export function uniqueName(name: string, profiles: RingProfile[]): string {
  const taken = new Set(profiles.map((p) => p.name));
  let candidate = name;
  for (let n = 1; taken.has(candidate); n++) candidate = `${name} (${n})`;
  return candidate;
}

/** Creates a profile, makes it active and returns its id. */
export function addProfile(app: string | null, name: string, slots: Slots = Array(SLOT_COUNT).fill(null)): string {
  const id = crypto.randomUUID();
  useRing.setState((s) => ({
    profiles: [...s.profiles, { id, name: uniqueName(name, s.profiles), app, slots: [...slots] }],
    active: { ...s.active, [app ?? '']: id }
  }));
  return id;
}

export const activate = (p: RingProfile) => useRing.setState((s) => ({ active: { ...s.active, [tabOf(p)]: p.id } }));

/** A ring for one button or key, starting as the general one is now. It takes over no tab. */
export function addLinkedProfile(link: string, name: string): void {
  useRing.setState((s) => ({
    profiles: [...s.profiles, {
      id: crypto.randomUUID(), name: uniqueName(name, s.profiles), app: null, link,
      slots: [...(profileOf(s, '')?.slots ?? DEFAULT_SLOTS)]
    }]
  }));
}

/** False when the name is empty or another profile has it (spec 7.2 row 8). */
export function renameProfile(id: string, name: string): boolean {
  const next = name.trim();
  if (!next || useRing.getState().profiles.some((p) => p.id !== id && p.name === next)) return false;
  useRing.setState((s) => ({ profiles: s.profiles.map((p) => (p.id === id ? { ...p, name: next, renamed: true } : p)) }));
  return true;
}

/** Renames a ring the app named itself. */
export function renameGenerated(id: string, name: string): void {
  useRing.setState((s) => ({ profiles: s.profiles.map((p) => (p.id === id ? { ...p, name: uniqueName(name, s.profiles) } : p)) }));
}

export function duplicateProfile(id: string): void {
  const source = useRing.getState().profiles.find((p) => p.id === id);
  if (source) addProfile(source.app, source.name, source.slots);
}

/** The last general profile cannot be removed. */
export const canRemove = (s: RingState, p: RingProfile) =>
  !p.link && (p.app !== null || s.profiles.filter((o) => o.app === null && !o.link).length > 1);

export function removeProfile(id: string): void {
  useRing.setState((s) => {
    const gone = s.profiles.find((p) => p.id === id);
    return gone && canRemove(s, gone) ? { profiles: s.profiles.filter((p) => p.id !== id) } : {};
  });
  useHistory.setState((h) => ({ past: h.past.filter((e) => e.id !== id), future: h.future.filter((e) => e.id !== id) }));
}

/** Removes a profile and saves that. If saving fails, everything is put back and the error is passed on. */
export async function deleteProfile(id: string): Promise<void> {
  const { profiles } = useRing.getState();
  const history = useHistory.getState();
  try {
    removeProfile(id);
  } catch (error) {
    // The same storage may refuse this write too; the screen still gets the profile back.
    try { useRing.setState({ profiles }); } catch { /* already reported by the first error */ }
    useHistory.setState(history);
    throw error;
  }
}
