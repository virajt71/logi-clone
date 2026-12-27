/**
 * Going from a button's or key's actions to its ring and back again: where the user was is kept while the
 * ring editor is open, and put back once the ring is saved.
 */
import { useEffect, useLayoutEffect, useState } from 'react';
import { PAGES, type DeviceId } from '../devices';
import { currentSection, useNav } from './nav';
import { useRing, useRingView } from './ring';

export interface Place {
  device: DeviceId;
  section: string;
  /** The application profile tab, and the button or key whose panel was open. */
  profile: string;
  control: string;
  /** How far the page and the panel were scrolled. */
  scroll: Record<(typeof SCROLLERS)[number], number>;
}

const SCROLLERS = ['.content', '.panel-body'] as const;

export function openRingFrom(device: DeviceId, profile: string, control: string, tab: string): void {
  const nav = useNav.getState();
  const scroll = Object.fromEntries(SCROLLERS.map((s) => [s, document.querySelector(s)?.scrollTop ?? 0])) as Place['scroll'];
  const from: Place = { device, section: currentSection(nav.sections, device), profile, control, scroll };
  useRingView.setState({ tab, editing: true, from, back: null });
  nav.selectSection('actions-ring', PAGES['actions-ring'].sections[0]!);
  nav.open({ screen: 'page', id: 'actions-ring' });
}

/** Saves the rings and goes back. False, staying where it is with the edits, when they cannot be saved. */
export function saveAndReturn(): boolean {
  const { from } = useRingView.getState();
  if (!from) return false;
  try {
    // Edits are written as they are made; writing them all again is what shows whether they can be.
    useRing.setState({ profiles: useRing.getState().profiles });
  } catch {
    return false;
  }
  useRingView.setState({ editing: false, from: null, back: from });
  const nav = useNav.getState();
  nav.selectSection(from.device, from.section);
  nav.open({ screen: 'device', id: from.device });
  return true;
}

/** For a device page: the place to show if the user has just come back to it, restoring the scroll once. */
export function useReturnedPlace(device: DeviceId): Place | null {
  const [place] = useState(() => {
    const { back } = useRingView.getState();
    return back?.device === device ? back : null;
  });
  useLayoutEffect(() => {
    if (!place) return;
    for (const selector of SCROLLERS) {
      const element = document.querySelector(selector);
      if (element) element.scrollTop = place.scroll[selector];
    }
  }, [place]);
  // Used once: opening the page again later starts where it always does.
  useEffect(() => useRingView.setState({ back: null }), []);
  return place;
}
