import { create } from 'zustand';
import { DEVICES, PAGES, type DeviceId, type PageId } from '../devices';

export type Route = { screen: 'home' } | { screen: 'device'; id: DeviceId } | { screen: 'page'; id: PageId };

interface NavStore {
  route: Route;
  /** Last section per screen. A device forgets its own on the way back to Home, so it opens on Buttons or Keys. */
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
  back: () => set((s) => ({
    route: { screen: 'home' },
    sections: Object.fromEntries(Object.entries(s.sections).filter(([id]) => !(id in DEVICES)))
  })),
  selectSection: (id, section) => set((s) => ({ sections: { ...s.sections, [id]: section } }))
}));

export function currentSection(sections: Record<string, string>, id: DeviceId | PageId): string {
  const all: readonly string[] = id in DEVICES ? DEVICES[id as DeviceId].sections : PAGES[id as PageId].sections;
  return sections[id] ?? all[0] ?? '';
}
