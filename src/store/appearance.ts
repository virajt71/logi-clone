/** The theme and Home view chosen under Settings. */
import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { localSettings } from './storage';
import { colours, isLight, PRESETS, type Theme } from './theme';

export type HomeView = 'cards' | 'grid' | 'list';

/** How many themes of one's own are kept. */
export const KEPT = 3;

interface Saved {
  /** A ready theme's id, or "mine:" and the name of one's own. */
  theme: string;
  mine: Theme[];
  view: HomeView;
}

export interface Appearance extends Saved {
  /** A theme being made, shown on the page until it is saved or left. */
  draft: Theme | null;
}

export const mineId = (name: string) => `mine:${name}`;

/** What a new install looks like. */
export const DEFAULT_LOOK: Saved = { theme: 'crimson', mine: [], view: 'grid' };

export function themeOf({ theme, mine }: Saved): Theme {
  return PRESETS[theme] ?? mine.find((t) => mineId(t.name) === theme) ?? PRESETS[DEFAULT_LOOK.theme]!;
}

/** The earlier form kept the accent apart from the theme; one that was changed becomes a theme of one's own. */
const OLD_ACCENTS: Record<string, string> = { blue: '#86aaff', violet: '#bda4ff', amber: '#ffb454', rose: '#ff94ac', green: '#80dc7e' };
export function migrate(old: unknown): Saved {
  const { theme = 'graphite', accent = 'teal', custom, view = 'cards' } = (old ?? {}) as { theme?: string; accent?: string; custom?: string; view?: HomeView };
  const picked = accent === 'custom' ? custom : OLD_ACCENTS[accent];
  const base = PRESETS[theme] ?? PRESETS.graphite!;
  if (!picked) return { theme, view, mine: [] };
  const own = { ...base, name: `${base.name} +`, accent: picked };
  return { theme: mineId(own.name), view, mine: [own] };
}

export const useAppearance = create<Appearance>()(
  persist((): Appearance => ({ ...DEFAULT_LOOK, draft: null }), {
    name: 'appearance', storage: localSettings<Saved>(), version: 1, migrate,
    partialize: ({ theme, mine, view }): Saved => ({ theme, mine, view })
  }));

/** Keeps a theme of one's own and puts it on; one of the same name is replaced, and the oldest makes room. */
export function saveTheme(made: Theme): void {
  useAppearance.setState((s) => ({ mine: [...s.mine.filter((t) => t.name !== made.name), made].slice(-KEPT), theme: mineId(made.name), draft: null }));
}

export function deleteTheme(name: string): void {
  useAppearance.setState((s) => ({ mine: s.mine.filter((t) => t.name !== name), theme: s.theme === mineId(name) ? DEFAULT_LOOK.theme : s.theme }));
}

/** Puts the theme on the page. The Actions Ring floats over the desktop, so it stays dark and takes only the accent. */
export function applyAppearance(root: HTMLElement, state: Appearance, ring = false): void {
  const theme = state.draft ?? themeOf(state);
  const all = colours(ring ? { ...PRESETS.graphite!, accent: theme.accent } : theme);
  // Graphite is what the stylesheet already says; only its accent is set.
  const plain = ring || (!state.draft && state.theme === 'graphite');
  root.removeAttribute('style');
  root.style.colorScheme = !ring && isLight(theme.bg) ? 'light' : 'dark';
  for (const [name, value] of Object.entries(all)) {
    if (!plain || name === '--accent' || name === '--on-accent') root.style.setProperty(name, value);
  }
}
