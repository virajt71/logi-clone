/** How a whole theme follows from three colours: the background, the cards and the accent. */

export interface Theme {
  name: string;
  bg: string;
  accent: string;
  /** null lets the cards follow the background. */
  card: string | null;
}

const preset = (name: string, bg: string, accent: string): Theme => ({ name, bg, accent, card: null });

/** The ready themes, by id. Graphite's own colours are the ones in tokens.css. */
export const PRESETS: Record<string, Theme> = {
  crimson: preset('Crimson', '#141516', '#ff0015'),
  graphite: preset('Graphite', '#141516', '#00e5cf'), black: preset('Black', '#000000', '#00e5cf'),
  midnight: preset('Midnight', '#0f1524', '#86aaff'), ocean: preset('Ocean', '#0a1d26', '#4fd2ee'),
  forest: preset('Forest', '#101c15', '#80dc7e'), plum: preset('Plum', '#1c1224', '#bda4ff'),
  rosewood: preset('Rosewood', '#231316', '#ff94ac'), espresso: preset('Espresso', '#1f1813', '#ffb454'),
  slate: preset('Slate', '#2a313c', '#86aaff'), dusk: preset('Dusk', '#2d323a', '#bda4ff'),
  mist: preset('Mist', '#c2c6cc', '#00655c'), sand: preset('Sand', '#d2c8b5', '#7a4a00')
};

export const isColour = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-f]{6}$/i.test(v);

const rgb = (hex: string) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));
const toHex = (channels: number[]) => `#${channels.map((v) => Math.round(Math.max(0, Math.min(255, v))).toString(16).padStart(2, '0')).join('')}`;
export const mix = (a: string, b: string, by: number) => {
  const to = rgb(b);
  return toHex(rgb(a).map((v, i) => v * (1 - by) + to[i]! * by));
};

/** How bright a colour is to the eye, from 0 to 1. */
export function luminance(hex: string): number {
  const [r, g, b] = rgb(hex).map((c) => c / 255).map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4)) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

export const isLight = (bg: string) => luminance(bg) > 0.3;

/** Hue in degrees, saturation and lightness in percent. */
export function fromHsl(h: number, s: number, l: number): string {
  const a = (s / 100) * Math.min(l / 100, 1 - l / 100);
  return toHex([0, 8, 4].map((n) => {
    const k = (n + h / 30) % 12;
    return 255 * (l / 100 - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)));
  }));
}

export function toHsl(hex: string): [number, number, number] {
  const [r, g, b] = rgb(hex).map((v) => v / 255) as [number, number, number];
  const max = Math.max(r, g, b), min = Math.min(r, g, b), d = max - min, l = (max + min) / 2;
  const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  const h = !d ? 0 : max === r ? ((g - b) / d + 6) % 6 : max === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [Math.round(h * 60), Math.round(s * 100), Math.round(l * 100)];
}

/** The accent, lightened or deepened until it reads on a dark or a light theme. */
export function readable(accent: string, light: boolean): string {
  let colour = isColour(accent) ? accent : PRESETS.graphite!.accent;
  for (let i = 0; i < 30 && (light ? luminance(colour) > 0.1 : luminance(colour) < 0.3); i++) colour = mix(colour, light ? '#000000' : '#ffffff', 0.1);
  return colour;
}

export const inkOn = (colour: string) => (luminance(colour) > 0.3 ? '#000000' : '#ffffff');

/** Every colour of the page that a theme sets, by its CSS name. Text is chosen so that it can be read. */
export function colours({ bg: picked, accent, card: pickedCard }: Theme): Record<string, string> {
  // A restored file could hold anything.
  const bg = isColour(picked) ? picked : PRESETS.graphite!.bg;
  const light = isLight(bg);
  const text = light ? '#16181b' : '#ffffff';
  const away = light ? '#000000' : '#ffffff';
  const card = isColour(pickedCard) ? pickedCard : mix(bg, '#ffffff', light ? 0.45 : 0.085);
  const raised = mix(card, away, 0.1);
  const acc = readable(accent, light);
  return {
    '--bg-app': bg, '--bg-surface': light ? '#ffffff' : '#000000', '--panel': mix(bg, card, 0.6), '--card': card, '--raised': raised,
    '--bezel': mix(card, text, 0.25), '--hairline': raised, '--text-primary': text, '--text-secondary': mix(text, bg, light ? 0.18 : 0.3),
    '--stage': mix(bg, light ? '#ffffff' : '#000000', 0.2), '--stage-dot': mix(bg, text, 0.14), '--glass': mix(bg, card, 0.4), '--node-bg': mix(card, away, 0.05),
    '--accent': acc, '--on-accent': inkOn(acc),
    ...(light ? {
      '--scroll-thumb': '#7d828a', '--battery': '#14551f', '--danger': '#9d1c10', '--on-danger': '#ffffff', '--warning': '#6b4a1f', '--warning-bg': '#f3e2bd'
    } : {})
  };
}
