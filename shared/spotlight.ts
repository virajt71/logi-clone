/** The pointer effect shown while a button assigned to "Spotlight Effects" is held. See docs/plans/spotlight-plan.md. */

export const SPOTLIGHT_ACTION = 'Spotlight Effects';
export const SPOTLIGHT_CHANNELS = { show: 'spotlight:show', change: 'spotlight:change', supported: 'spotlight:supported',
  magnify: 'spotlight:magnify', source: 'spotlight:source' } as const;

export type SpotlightEffect = 'highlight' | 'laser' | 'magnify';

/** One set for every button and application. Percentages are from 0 to 100; `laserHue` is a place on the colour wheel. */
export interface SpotlightSettings {
  effect: SpotlightEffect;
  contrast: number;
  highlightSize: number;
  laserSize: number;
  laserHue: number;
  magnifySize: number;
  /** In tenths: 20 is twice as large. */
  magnifyZoom: number;
}

export const SPOTLIGHT_DEFAULTS: SpotlightSettings =
  { effect: 'highlight', contrast: 80, highlightSize: 43, laserSize: 12, laserHue: 0, magnifySize: 50, magnifyZoom: 20 };

/** The sliders' starting values, keeping the effect chosen. */
export const resetSpotlight = (s: SpotlightSettings): SpotlightSettings => ({ ...SPOTLIGHT_DEFAULTS, effect: s.effect });

/** Saved or imported settings, with anything missing or out of range made good. */
export function readSpotlight(value: unknown): SpotlightSettings {
  const v = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const number = (k: Exclude<keyof SpotlightSettings, 'effect'>, most: number, least = 0) =>
    typeof v[k] === 'number' && Number.isFinite(v[k]) ? Math.round(Math.min(most, Math.max(least, v[k] as number))) : SPOTLIGHT_DEFAULTS[k];
  // Settings saved by the first version had a tick for each effect; a ticked laser was the one added by hand.
  const effect = v.effect === 'highlight' || v.effect === 'laser' || v.effect === 'magnify' ? v.effect : v.laser === true ? 'laser' : 'highlight';
  return {
    effect,
    contrast: number('contrast', 100),
    highlightSize: number('highlightSize', 100),
    laserSize: number('laserSize', 100),
    laserHue: number('laserHue', 360),
    magnifySize: number('magnifySize', 100),
    magnifyZoom: number('magnifyZoom', 40, 15)
  };
}

/** Between the lens and the part of the screen it shows. */
const LENS_GAP = 16;

/**
 * Where the magnifying lens goes and what it shows, in the display's own pixels. It stands beside the pointer,
 * up and to the right where there is room, so that it never shows itself. The helper does the same on Linux.
 */
export function lensPlace(
  pointer: { x: number; y: number }, screen: { width: number; height: number },
  { magnifySize, magnifyZoom }: Pick<SpotlightSettings, 'magnifySize' | 'magnifyZoom'>
) {
  const diameter = screen.height * (100 + 3 * magnifySize) / 1000;
  const side = diameter * 10 / magnifyZoom;
  const off = side / 2 + diameter / 2 + LENS_GAP;
  return {
    diameter,
    centre: {
      x: pointer.x + off + diameter / 2 <= screen.width ? pointer.x + off : pointer.x - off,
      y: pointer.y - off - diameter / 2 >= 0 ? pointer.y - off : pointer.y + off
    },
    source: { x: pointer.x - side / 2, y: pointer.y - side / 2, side }
  };
}

/** What one overlay window is to draw. `pointer` is within the window, or null when it is on another display. */
export interface SpotlightFrame {
  effect: SpotlightEffect;
  settings: SpotlightSettings;
  pointer: { x: number; y: number } | null;
}

export interface SpotlightBridge {
  /** Whether the effect can be drawn on this system, and so has settings to show. */
  supported(): boolean;
  /** Whether the magnifier can be drawn here too; it needs more than the other effects. */
  magnifies(): boolean;
  /** For an overlay showing the magnifier: the screen it covers, to read. */
  source(): Promise<string | null>;
  /** Tell the overlay of a changed setting at once, so that it shows while a slider is dragged. */
  change(settings: SpotlightSettings): void;
  /** null clears the window. Returns how to stop listening. */
  onShow(listener: (frame: SpotlightFrame | null) => void): () => void;
}
