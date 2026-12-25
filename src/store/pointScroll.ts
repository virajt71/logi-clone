import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { localSettings } from './storage';

/** Mouse settings (spec 3.6). Stored locally only; nothing is sent to a device. Percentages are 0-100. */
export interface PointScrollSettings {
  scrollDirection: 'Inverted' | 'Standard';
  smoothScrolling: boolean;
  smartShift: boolean;
  sensitivity: number;
  scrollMode: 'Free spin' | 'Ratchet';
  thumbSpeed: number;
  thumbDirection: 'Default' | 'Inverted';
  pointerSpeed: number;
}

export const DEFAULTS: PointScrollSettings = {
  scrollDirection: 'Standard',
  smoothScrolling: false,
  smartShift: true,
  sensitivity: 83,
  scrollMode: 'Ratchet',
  thumbSpeed: 50,
  thumbDirection: 'Default',
  pointerSpeed: 50
};

export const usePointScroll = create<PointScrollSettings>()(
  persist(() => DEFAULTS, {
    name: 'point-scroll',
    storage: localSettings<PointScrollSettings>()
  })
);

export const update = (patch: Partial<PointScrollSettings>) => usePointScroll.setState(patch);

export type PanelId = 'scroll' | 'thumb' | 'pointer';

export const PANEL_TITLES: Record<PanelId, string> = { scroll: 'Scroll wheel', thumb: 'Thumb wheel', pointer: 'Pointer speed' };

const onOff = (v: boolean) => (v ? 'On' : 'Off');

/** Live values shown on the device image. The scroll mode is deliberately not listed (spec 3.6). */
export function calloutLines(id: PanelId, s: PointScrollSettings): string[] {
  if (id === 'scroll') {
    return [`Scroll direction: ${s.scrollDirection}`, `Smooth scrolling: ${onOff(s.smoothScrolling)}`, `SmartShift: ${onOff(s.smartShift)}`];
  }
  if (id === 'thumb') return [`Speed: ${s.thumbSpeed}%`, `Scroll direction: ${s.thumbDirection}`];
  return [`Speed: ${s.pointerSpeed}%`];
}
