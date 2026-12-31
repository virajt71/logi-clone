import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type { DeviceId } from '../devices';
import { useDeviceSettings } from './deviceSettings';
import { useNav, type Route } from './nav';
import { localSettings } from './storage';

export type Chapter = 'Overview' | 'Mouse' | 'Keyboard' | 'Actions Ring';

export interface TourStep {
  /** The first and last steps are panels in the middle of the window; the others are cards beside their part. */
  kind?: 'welcome' | 'finish';
  chapter?: Chapter;
  icon?: 'devices' | 'mouse' | 'keyboard' | 'flow' | 'ring';
  route: Route;
  section?: string;
  /** The parts of the screen the step is about, all lit as one. */
  target?: string;
  title: string;
  text: string;
  /** A wider, lower card, to fit above a part as wide as the keyboard. */
  wide?: boolean;
}

const home: Route = { screen: 'home' };
const mouse: Route = { screen: 'device', id: 'mouse' };
const keyboard: Route = { screen: 'device', id: 'keyboard' };
const onHome = { route: home, chapter: 'Overview', icon: 'devices' } as const;
const onMouse = { route: mouse, chapter: 'Mouse', icon: 'mouse' } as const;
const onKeyboard = { route: keyboard, chapter: 'Keyboard', icon: 'keyboard', wide: true } as const;

const STEPS: TourStep[] = [
  { route: home, kind: 'welcome', title: 'Welcome to Tactile',
    text: 'Make your Logitech mouse and keyboard work your way.' },
  { ...onHome, target: '.devices', title: 'Your devices',
    text: 'Open a device to change what it does. Under its name you see whether it is connected, and its battery.' },
  { ...onHome, target: '.home .topbar-end', title: 'More from here',
    text: 'The buttons up here open the Actions Ring, add a device and change the settings of Tactile.' },
  { ...onMouse, section: 'BUTTONS', target: '.stage', title: 'Mouse buttons',
    text: 'Click a label to choose what that button does: an action, a keyboard shortcut or the Actions Ring.' },
  { ...onMouse, section: 'BUTTONS', target: '.profile-tabs', title: 'Per-application settings',
    text: 'Press Add to give one application its own settings. They take over while that application is in front.' },
  { ...onMouse, section: 'POINT AND SCROLL', target: '.stage', title: 'Point and scroll',
    text: 'Set the pointer speed, the scrolling of the main wheel and what the thumb wheel does.' },
  { ...onMouse, section: 'FLOW', icon: 'flow', title: 'Flow',
    // Before pairing: the two computers and the button. After: the arrangement and the paired computers.
    target: '.flow .pair-art, .flow .panel-card > .primary, .flow .flow-stage, .flow .flow-peers',
    text: 'Pair up to three computers on the same network, then arrange their screens. The pointer and the keyboard move between them.' },
  { ...onKeyboard, section: 'KEYS', target: '.keyboard-stage', title: 'Keyboard keys',
    text: 'Click a highlighted key to choose what it does. Applications can have their own keys here too.' },
  { ...onKeyboard, section: 'BACKLIGHTING', target: '.keyboard-stage', title: 'Backlighting',
    text: 'With the keyboard connected, choose the light effect and brightness, and when the light turns off.' },
  { ...onKeyboard, section: 'EASY-SWITCH', target: '.easy-switch .channels, .easy-switch .keyboard-stage', title: 'Easy-Switch',
    text: 'See which computer each of the three channels of the keyboard belongs to, and which one is in use.' },
  { route: { screen: 'page', id: 'actions-ring' }, chapter: 'Actions Ring', icon: 'ring', target: '.ring-stage', title: 'Actions Ring',
    text: 'Click a slot to fill the ring with actions. Open it with a button, a key or the shortcut set under the gear.' },
  { route: home, kind: 'finish', title: 'You’re ready',
    text: 'Pick something to set up first, or just start using Tactile.' }
];

/** The steps for the devices still on Home. */
export const tourSteps = (removed: readonly DeviceId[]): TourStep[] =>
  STEPS.filter((s) => s.route.screen !== 'device' || !removed.includes(s.route.id));

/** How far the tour is in each chapter, and where in its own chapter the step stands. */
export function chapterProgress(steps: readonly TourStep[], index: number) {
  const names = [...new Set(steps.flatMap((s) => s.chapter ?? []))];
  const inChapter = (name: Chapter) => steps.flatMap((s, i) => (s.chapter === name ? [i] : []));
  const chapters = names.map((name) => {
    const at = inChapter(name);
    return { name, fill: Math.round((100 * at.filter((i) => i <= index).length) / at.length) };
  });
  const name = steps[index]?.chapter;
  const own = name ? inChapter(name) : [];
  return { chapters, current: name ? { name, n: own.indexOf(index) + 1, total: own.length } : null };
}

interface Tour {
  /** Finished or skipped once, so it no longer opens by itself. */
  seen: boolean;
  /** The step shown, or null while the tour is closed. */
  step: number | null;
}

export const useTour = create<Tour>()(
  persist((): Tour => ({ seen: false, step: null }), {
    name: 'tour', storage: localSettings<Pick<Tour, 'seen'>>(), partialize: ({ seen }) => ({ seen })
  })
);

/** Opens the screen a step is about, then shows the step. */
function show(index: number): void {
  const step = tourSteps(useDeviceSettings.getState().removed)[index];
  if (!step) return finishTour();
  const nav = useNav.getState();
  if (step.route.screen === 'home') nav.back();
  else {
    nav.open(step.route);
    if (step.route.screen === 'device' && step.section) nav.selectSection(step.route.id, step.section);
  }
  useTour.setState({ step: index });
}

export const startTour = () => show(0);
export function offerTour(): void {
  const { seen, step } = useTour.getState();
  if (!seen && step === null) startTour();
}
export function nextTour(): void {
  const { step } = useTour.getState();
  if (step !== null) show(step + 1);
}
export function backTour(): void {
  const { step } = useTour.getState();
  if (step) show(step - 1);
}
/** Closes the tour for good, at Home or at the screen chosen to set up first. */
export function finishTour(to?: { id: 'mouse'; section: string } | { id: 'actions-ring' }): void {
  const nav = useNav.getState();
  nav.back();
  if (to?.id === 'mouse') {
    nav.open({ screen: 'device', id: 'mouse' });
    nav.selectSection('mouse', to.section);
  } else if (to) nav.open({ screen: 'page', id: to.id });
  useTour.setState({ seen: true, step: null });
}
