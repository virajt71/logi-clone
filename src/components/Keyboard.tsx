import type { ReactNode } from 'react';

/**
 * The MX Mechanical's full-size layout in key units, measured from a top-view photo: its spacing, two key
 * shades and legend positions, with US/Linux labels. Drawn in CSS and SVG, with no Logitech art or logo.
 */
type Kind = 'letter' | 'mod';
export interface Key {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Set for keys a screen may make interactive or outline. */
  id?: string;
  legend: string;
  /** A second, dimmer legend under the first. */
  sub?: string;
  kind: Kind;
}

/** Line icons for keys whose legend is a symbol, on a 24 x 24 grid. */
const ICONS: Record<string, string> = {
  kbdim: 'M4 17h16M8 17c0-5 8-5 8 0M12 8v1M6 11l1 1M18 11l-1 1',
  kbbright: 'M4 18h16M8 18c0-6 8-6 8 0M12 5v4M4 9l3 3M20 9l-3 3M3 15h2M19 15h2',
  dictate: 'M11 7a3.5 3.5 0 1 0 .1 0M5 21c0-7 12-7 12 0M17 6c2 2 2 6 0 8M20 4c3 3 3 9 0 12',
  snip: 'M4 9V5h4M16 5h4v4M20 15v4h-4M8 19H4v-4M12 9v6M9 12h6',
  volup: 'M4 9h4l5-4v14l-5-4H4zM16 9a4 4 0 0 1 0 6M19 6a8 8 0 0 1 0 12',
  search: 'M10 4a6 6 0 1 0 .1 0M15 15l5 5',
  devices: 'M3 6h12v9H3zM6 19h6M17 9h4v10h-4z',
  dim: 'M12 9a3 3 0 1 0 .1 0M12 4v1M12 19v1M4 12h1M19 12h1',
  bright: 'M12 8a4 4 0 1 0 .1 0M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',
  tasks: 'M4 6h10v12H4zM17 8v8M20 9v6',
  bell: 'M6 17V11a6 6 0 0 1 12 0v6l2 2H4zM10 21h4',
  mic: 'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM6 11a6 6 0 0 0 12 0M12 17v4',
  emoji: 'M12 3a9 9 0 1 0 .1 0M8 14c2 3 6 3 8 0M9 9v1M15 9v1',
  micoff: 'M9 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM6 11a6 6 0 0 0 12 0M12 17v4M4 4l16 16',
  prev: 'M18 6l-8 6 8 6zM7 6v12',
  play: 'M5 6l8 6-8 6zM16 6v12M20 6v12',
  next: 'M6 6l8 6-8 6zM17 6v12',
  mute: 'M4 9h4l5-4v14l-5-4H4zM17 9l5 6M22 9l-5 6',
  voldown: 'M4 9h4l5-4v14l-5-4H4zM17 9a4 4 0 0 1 0 6',
  light: 'M9 18h6M10 21h4M8 11a4 4 0 1 1 8 0c0 3-2 3-2 5h-4c0-2-2-2-2-5z',
  calc: 'M6 3h12v18H6zM9 7h6M9 12h.1M12 12h.1M15 12h.1M9 16h.1M12 16h.1M15 16h.1',
  shot: 'M4 8h4l2-3h4l2 3h4v11H4zM12 10a3.5 3.5 0 1 0 .1 0',
  menu: 'M5 7h14M5 12h14M5 17h14',
  lock: 'M6 11h12v9H6zM8.5 11V8a3.5 3.5 0 0 1 7 0v3'
};

type Cell = [legend: string, width?: number, id?: string];

/** Lays cells left to right. A legend starting with ':' names an icon; '|' splits off a second legend. */
function row(y: number, x: number, cells: Cell[]): Key[] {
  return cells.map(([text, w = 1, id]) => {
    const [legend = '', sub] = text === '|' ? ['|'] : text.split('~');
    const key: Key = { x, y, w, h: 1, id, legend, sub, kind: /^([a-z]{2}|:)/.test(legend) ? 'mod' : 'letter' };
    x += w;
    return key;
  });
}
const chars = (text: string): Cell[] => text.split(' ').map((c) => [c]);
const F_ICONS = ['dim', 'bright', 'kbdim', 'kbbright', 'dictate', 'emoji', 'snip', 'micoff', 'prev', 'play', 'next', 'mute'];
const tall = (x: number, y: number, legend: string): Key => ({ x, y, w: 1, h: 2, legend, kind: /^[a-z]/.test(legend) ? 'mod' : 'letter' });
const NAV_X = 15.2;
const PAD_X = 18.4;

export const LAYOUT: readonly Key[] = [
  ...row(0, 0, [['esc~:lock'], ...F_ICONS.map((icon, i): Cell => [`:${icon}~F${i + 1}`, 1, `f${i + 1}`]), [':voldown~:light', 1, 'light'], [':volup']]),
  ...row(0, NAV_X, [['1~:devices', 1, 'switch1'], ['2~:devices', 1, 'switch2'], ['3~:devices', 1, 'switch3']]),
  ...row(0, PAD_X, [[':calc', 1, 'top1'], [':shot', 1, 'top2'], [':search~:menu', 1, 'top3'], [':lock', 1, 'top4']]),
  ...row(1, 0, [...['` ~', '1 !', '2 @', '3 #', '4 $', '5 %', '6 ^', '7 &', '8 *', '9 (', '0 )', '- _', '= +'].map((c): Cell => [c]), ['←', 2]]),
  ...row(2, 0, [['⇥', 1.5], ...chars('Q W E R T Y U I O P [ ]'), ['\\', 1.5]]),
  ...row(3, 0, [['⇪', 1.75], ...chars("A S D F G H J K L ; '"), ['↵', 2.25]]),
  ...row(4, 0, [['⇧', 2.25], ...chars('Z X C V B N M , . /'), ['⇧', 2.75]]),
  ...row(5, 0, [['ctrl', 1.25], ['super', 1.25], ['alt', 1.25], ['', 6.25], ['alt', 1.25], ['fn', 1.25, 'fn'], ['menu', 1.25], ['ctrl', 1.25]]),
  ...row(1, NAV_X, [['ins', 1, 'insert'], ['home', 1, 'home'], ['pg up', 1, 'page-up']]),
  ...row(2, NAV_X, [['del', 1, 'delete'], ['end', 1, 'end'], ['pg dn', 1, 'page-down']]),
  ...row(4, NAV_X + 1, chars('↑')),
  ...row(5, NAV_X, chars('← ↓ →')),
  ...row(1, PAD_X, [['num'], ['/'], ['*'], ['−']]),
  ...row(2, PAD_X, [['7~home'], ['8~▲'], ['9~pg up']]), tall(PAD_X + 3, 2, '+'),
  ...row(3, PAD_X, [['4~◀'], ['5'], ['6~▶']]),
  ...row(4, PAD_X, [['1~end'], ['2~▼'], ['3~pg dn']]), tall(PAD_X + 3, 4, 'enter'),
  ...row(5, PAD_X, [['0~ins', 2], ['.~del']])
];

/** The lighter keys of the two-tone board: F1-F4, F9-F12, the typing block and the number pad's digits. */
function shadeOf({ x, y, id, legend }: Key): 'cap' | 'cap dark' {
  const mid = y === 0
    ? /^f([1-4]|9|1[0-2])$/.test(id ?? '')
    : x < 15 ? y < 5 && !'←⇥⇪↵⇧'.includes(legend) : x >= PAD_X && /^[0-9.]$/.test(legend);
  return mid ? 'cap' : 'cap dark';
}

const W = 22.8;
/** The bar above the keys, with the status light. */
const TOP = 0.7;
const H = 6.2 + TOP;
const place = ({ x, y, w, h }: Key) => ({
  left: `${((x + 0.2) / W) * 100}%`,
  top: `${((y + TOP + 0.1) / H) * 100}%`,
  width: `${((w - 0.1) / W) * 100}%`,
  height: `${((h - 0.1) / H) * 100}%`
});

function legendPart(text: string, className: string): ReactNode {
  if (!text.startsWith(':')) return <span className={className}>{text}</span>;
  return <svg className={className} viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[text.slice(1)]} /></svg>;
}

const legendOf = (key: Key): ReactNode => (
  <>
    {legendPart(key.legend, `legend ${key.kind}`)}
    {key.sub && legendPart(key.sub, 'legend sub')}
  </>
);

/** `render` turns a named key into something interactive (return null to leave it as drawn). */
export function Keyboard({ render, outlined = [], children }:
  { render?(id: string, style: object, legend: ReactNode, shade: string): ReactNode; outlined?: string[]; children?: ReactNode }) {
  return (
    <span className="keyboard-board art keyboard">
      <span className="board-bar" aria-hidden="true" />
      {LAYOUT.map((key, i) => {
        const shade = shadeOf(key);
        const custom = key.id && render ? render(key.id, place(key), legendOf(key), shade) : null;
        if (custom) return custom;
        return (
          <span key={i} className={key.id && outlined.includes(key.id) ? `${shade} outlined` : shade} style={place(key)} aria-hidden="true">
            {legendOf(key)}
          </span>
        );
      })}
      {children}
    </span>
  );
}
