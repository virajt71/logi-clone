import { create } from 'zustand';
import { DEVICES, PAGES, type DeviceId, type PageId } from '../devices';

export type Route = { screen: 'home' } | { screen: 'device'; id: DeviceId } | { screen: 'page'; id: PageId };

interface NavStore {
  route: Route;
  /** Last section per screen, kept for this session only (spec 3.4, 3.14). */
  sections: Record<string, string>;
  open(route: Route): void;
  back(): void;
  selectSection(id: DeviceId | PageId, section: string): void;
}

// Every screen is one level below Home, so back needs no history stack yet.
export const useNav = create<NavStore>((set) => ({
  route: { screen: 'home' },
  sections: {},
  open: (route) => set({ route }),
  back: () => set({ route: { screen: 'home' } }),
  selectSection: (id, section) => set((s) => ({ sections: { ...s.sections, [id]: section } }))
}));

export function currentSection(sections: Record<string, string>, id: DeviceId | PageId): string {
  const all: readonly string[] = id in DEVICES ? DEVICES[id as DeviceId].sections : PAGES[id as PageId].sections;
  return sections[id] ?? all[0] ?? '';
}
