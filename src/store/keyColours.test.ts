import { describe, expect, it } from 'vitest';
import { colours, luminance, mix, PRESETS } from './theme';

// From styles/tokens.css: the keycaps are the same in every theme.
const KEY_DARK = '#454649';
const LEGEND = '#e8eaec';

const contrast = (a: string, b: string) => {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y) as [number, number];
  return (high + 0.05) / (low + 0.05);
};

describe('remappable keys', () => {
  it.each(Object.entries(PRESETS))('can be read in the %s theme, at rest and filled', (_, theme) => {
    const c = colours(theme);
    // At rest: 25% accent on the dark keycap.
    expect(contrast(LEGEND, mix(KEY_DARK, c['--accent']!, 0.25))).toBeGreaterThanOrEqual(4.5);
    // Hovered or selected: filled with the accent.
    expect(contrast(c['--on-accent']!, c['--accent']!)).toBeGreaterThanOrEqual(4.5);
  });
});
