/** The pointer effect shown while a button assigned to "Spotlight Effects" is held. See docs/plans/spotlight-plan.md. */

export const SPOTLIGHT_ACTION = 'Spotlight Effects';
export const SPOTLIGHT_CHANNELS = { show: 'spotlight:show', change: 'spotlight:change', supported: 'spotlight:supported' } as const;

export type SpotlightEffect = 'highlight' | 'laser';

/** One set for every button and application. Percentages are from 0 to 100; `laserHue` is a place on the colour wheel. */
export interface SpotlightSettings {
  effect: SpotlightEffect;
  contrast: number;
  highlightSize: number;
  laserSize: number;
  laserHue: number;
}

export const SPOTLIGHT_DEFAULTS: SpotlightSettings =
  { effect: 'highlight', contrast: 80, highlightSize: 43, laserSize: 12, laserHue: 0 };

/** The sliders' starting values, keeping the effect chosen. */
export const resetSpotlight = (s: SpotlightSettings): SpotlightSettings => ({ ...SPOTLIGHT_DEFAULTS, effect: s.effect });

/** Saved or imported settings, with anything missing or out of range made good. */
export function readSpotlight(value: unknown): SpotlightSettings {
  const v = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const number = (k: 'contrast' | 'highlightSize' | 'laserSize' | 'laserHue', most: number) =>
    typeof v[k] === 'number' && Number.isFinite(v[k]) ? Math.round(Math.min(most, Math.max(0, v[k] as number))) : SPOTLIGHT_DEFAULTS[k];
  // Settings saved by the first version had a tick for each effect; a ticked laser was the one added by hand.
  const effect = v.effect === 'highlight' || v.effect === 'laser' ? v.effect : v.laser === true ? 'laser' : 'highlight';
  return {
    effect,
    contrast: number('contrast', 100),
    highlightSize: number('highlightSize', 100),
    laserSize: number('laserSize', 100),
    laserHue: number('laserHue', 360)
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
  /** Tell the overlay of a changed setting at once, so that it shows while a slider is dragged. */
  change(settings: SpotlightSettings): void;
  /** null clears the window. Returns how to stop listening. */
  onShow(listener: (frame: SpotlightFrame | null) => void): () => void;
}
