/** The pointer effect shown while a button assigned to "Spotlight Effects" is held. See docs/spotlight-plan.md. */

export const SPOTLIGHT_ACTION = 'Spotlight Effects';
export const SPOTLIGHT_CHANNELS = { show: 'spotlight:show' } as const;

export type SpotlightEffect = 'highlight' | 'laser';

/** One set for every button and application. Percentages are from 0 to 100; `laserHue` is in degrees. */
export interface SpotlightSettings {
  highlight: boolean;
  laser: boolean;
  contrast: number;
  highlightSize: number;
  laserSize: number;
  laserHue: number;
}

export const SPOTLIGHT_DEFAULTS: SpotlightSettings =
  { highlight: true, laser: false, contrast: 80, highlightSize: 43, laserSize: 12, laserHue: 0 };

/** Saved or imported settings, with anything missing or out of range made good. */
export function readSpotlight(value: unknown): SpotlightSettings {
  const v = (value && typeof value === 'object' ? value : {}) as Record<string, unknown>;
  const flag = (k: 'highlight' | 'laser') => (typeof v[k] === 'boolean' ? (v[k] as boolean) : SPOTLIGHT_DEFAULTS[k]);
  const number = (k: 'contrast' | 'highlightSize' | 'laserSize' | 'laserHue', most: number) =>
    typeof v[k] === 'number' && Number.isFinite(v[k]) ? Math.round(Math.min(most, Math.max(0, v[k] as number))) : SPOTLIGHT_DEFAULTS[k];
  const highlight = flag('highlight');
  const laser = flag('laser');
  return {
    // With nothing ticked the button would do nothing at all.
    highlight: highlight || !laser,
    laser,
    contrast: number('contrast', 100),
    highlightSize: number('highlightSize', 100),
    laserSize: number('laserSize', 100),
    laserHue: number('laserHue', 360)
  };
}

export const effectsOf = (s: SpotlightSettings): SpotlightEffect[] =>
  (['highlight', 'laser'] as const).filter((e) => s[e]);

/** What one overlay window is to draw. `pointer` is within the window, or null when it is on another display. */
export interface SpotlightFrame {
  effect: SpotlightEffect;
  settings: SpotlightSettings;
  pointer: { x: number; y: number } | null;
}

export interface SpotlightBridge {
  /** null clears the window. Returns how to stop listening. */
  onShow(listener: (frame: SpotlightFrame | null) => void): () => void;
}
