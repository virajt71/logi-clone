import { beforeEach, expect, it } from 'vitest';
import { DEFAULT_LOOK, deleteTheme, KEPT, migrate, mineId, saveTheme, themeOf, useAppearance } from './appearance';
import { colours, fromHsl, luminance, PRESETS, toHsl } from './theme';

const contrast = (a: string, b: string) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
};

beforeEach(() => useAppearance.setState({ theme: 'graphite', mine: [], view: 'cards', draft: null }));

it('keeps text and accent readable on every ready theme and on the darkest and lightest of one\'s own', () => {
  const backgrounds = [0, 120, 240, 300].flatMap((h) => [fromHsl(h, 60, 0), fromHsl(h, 60, 22), fromHsl(h, 40, 74), fromHsl(h, 40, 84)]);
  const themes = [...Object.values(PRESETS), ...backgrounds.map((bg) => ({ name: 'x', bg, accent: '#777777', card: null }))];
  for (const theme of themes) {
    const c = colours(theme);
    expect(contrast(c['--text-primary']!, c['--card']!), theme.bg).toBeGreaterThan(4.5);
    expect(contrast(c['--text-secondary']!, c['--bg-app']!), theme.bg).toBeGreaterThan(4.5);
    expect(contrast(c['--on-accent']!, c['--accent']!), theme.bg).toBeGreaterThan(4.5);
  }
});

it('reads a colour back as it was given', () => {
  expect(fromHsl(...toHsl('#1b1230'))).toMatch(/^#1[abc]1[123]3[01]$/);
  expect(colours({ name: 'x', bg: 'nonsense', accent: '', card: 'red' })['--bg-app']).toBe(PRESETS.graphite!.bg);
});

it('keeps a few themes of one\'s own, and falls back when the one in use is deleted', () => {
  for (let i = 1; i <= KEPT + 1; i++) saveTheme({ name: `T${i}`, bg: '#101010', accent: '#00ff00', card: null });
  expect(useAppearance.getState().mine.map((t) => t.name)).toEqual(['T2', 'T3', 'T4']);
  expect(themeOf(useAppearance.getState()).name).toBe('T4');
  deleteTheme('T4');
  expect(useAppearance.getState().theme).toBe(DEFAULT_LOOK.theme);
});

it('starts a new install on the red theme with the devices in a grid', () => {
  const fresh = useAppearance.getInitialState();
  expect(themeOf(fresh)).toMatchObject({ name: 'Crimson', bg: '#141516', accent: '#ff0015', card: null });
  expect(fresh.view).toBe('grid');
});

it('carries an accent chosen before over as a theme of one\'s own', () => {
  expect(migrate({ theme: 'mist', accent: 'teal', view: 'list' })).toEqual({ theme: 'mist', view: 'list', mine: [] });
  const moved = migrate({ theme: 'midnight', accent: 'custom', custom: '#ff0000', view: 'grid' });
  expect(moved.theme).toBe(mineId('Midnight +'));
  expect(moved.mine[0]).toMatchObject({ bg: PRESETS.midnight!.bg, accent: '#ff0000' });
});
