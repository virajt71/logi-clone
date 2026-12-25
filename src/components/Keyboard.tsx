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
  dim: 'M12 9a3 3 0 1 0 .1 0M12 5.5v.5M12 18v.5M5.5 12h.5M18 12h.5M7.5 7.5l.3.3M16.2 16.2l.3.3M7.5 16.5l.3-.3M16.2 7.8l.3-.3',
  bright: 'M12 8a4 4 0 1 0 .1 0M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',
  kbdim: 'M3 17h18M8 16c0-5 8-5 8 0M12 8v.5M6.5 11l.5.5M17.5 11l-.5.5',
  kbbright: 'M3 18h18M8 17c0-6 8-6 8 0M12 5v4M4.5 9.5l3 2.5M19.5 9.5l-3 2.5M2.5 14.5h3M18.5 14.5h3',
  dictate: 'M10 4a4 4 0 1 0 .1 0M3 21c0-9 14-9 14 0M16 5c2 2 2 5 0 7M19 3c3 3 3 8 0 11',
  emoji: 'M12 3a9 9 0 1 0 .1 0M7.5 14c2 4 7 4 9 0zM9 8.500v1M15 8.500v1',
  snip: 'M3 8V3h5M16 3h2M3 16v5h3M7 9h3l1.500-2h3L16 9h4v11H7zM13.500 12a2.500 2.500 0 1 0 .1 0',
  micoff: 'M6 6a3 3 0 0 1 6 0v5a3 3 0 0 1-6 0zM3 11a6 6 0 0 0 12 0M9 17v4M16 8l6 6M22 8l-6 6',
  prev: 'M12 6v12l-9-6zM21 6v12l-9-6z',
  play: 'M3 5l11 7-11 7zM16 5h2.500v14H16zM20.500 5H23v14h-2.500z',
  next: 'M3 6l9 6-9 6zM12 6l9 6-9 6z',
  mute: 'M3 9h4l5-4v14l-5-4H3zM15 9l6 6M21 9l-6 6',
  voldown: 'M5 9h4l5-4v14l-5-4H5zM17 9a4 4 0 0 1 0 6',
  volup: 'M3 9h4l5-4v14l-5-4H3zM15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12M21 4a12 12 0 0 1 0 16',
  light: 'M9 18h6M10 21h4M8 9a4 4 0 1 1 8 0c0 3-2 4-2 6h-4c0-2-2-3-2-6z',
  devices: 'M2 7h11v9H2zM1 19h13M16 5h6v14h-6zM18 16h2',
  calc: 'M6 3h12v18H6zM9 6.500h6v2H9zM9 12h.1M12 12h.1M15 12h.1M9 15h.1M12 15h.1M15 15h.1M9 18h.1M12 18h.1M15 18h.1',
  shot: 'M14 5H3v14h18v-7M10 15l1-4 8-8 3 3-8 8z',
  search: 'M10 4a6 6 0 1 0 .1 0M15 15l6 6',
  menu: 'M4 4h16v16H4zM8 9h8M8 12h8M8 15h8',
  lock: 'M5 11h14v10H5zM8 11V7a4 4 0 0 1 8 0',
  fnlock: 'M4 10h16v12H4zM8 10V6a4 4 0 0 1 8 0M10 19v-6h3M8.500 15.500H12M14 19v-4c3-1 3 1 3 4',
  numlock: 'M2 6h9v12H2zM2 6l9 12M11 6L2 18M14 3v18M17 12h6v8h-6zM18.500 12v-2a1.500 1.500 0 0 1 3 0v2',
  tab: 'M1 12h19M14 6l6 6-6 6M23 5v14',
  caps: 'M12 2l9 9h-5v5H8v-5H3zM8 19h8v3H8z',
  shift: 'M12 3l9 9h-5v8H8v-8H3z',
  back: 'M22 12H3M9 6l-6 6 6 6',
  enter: 'M21 5v8H4M9 8l-5 5 5 5',
  up: 'M12 6l7 11H5z',
  down: 'M12 18L5 7h14z',
  left: 'M6 12l11-7v14z',
  right: 'M18 12L7 19V5z'
};

type Cell = [legend: string, width?: number, id?: string];

/** Symbols printed solid rather than as an outline. */
const FILLED = new Set(['prev', 'play', 'next', 'up', 'down', 'left', 'right']);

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
  ...row(0, 0, [['esc~:fnlock'], ...F_ICONS.map((icon, i): Cell => [`:${icon}~F${i + 1}`, 1, `f${i + 1}`]), [':voldown~:light', 1, 'light'], [':volup']]),
  ...row(0, NAV_X, [['1~:devices', 1, 'switch1'], ['2~:devices', 1, 'switch2'], ['3~:devices', 1, 'switch3']]),
  ...row(0, PAD_X, [[':calc', 1, 'top1'], [':shot', 1, 'top2'], [':search~:menu', 1, 'top3'], [':lock', 1, 'top4']]),
  ...row(1, 0, [...['` ~', '1 !', '2 @', '3 #', '4 $', '5 %', '6 ^', '7 &', '8 *', '9 (', '0 )', '- _', '= +'].map((c): Cell => [c]), [':back', 2]]),
  ...row(2, 0, [[':tab', 1.5], ...chars('Q W E R T Y U I O P [ ]'), ['\\', 1.5]]),
  ...row(3, 0, [[':caps', 1.75], ...chars("A S D F G H J K L ; '"), [':enter', 2.25]]),
  ...row(4, 0, [[':shift', 2.25], ...chars('Z X C V B N M , . /'), [':shift', 2.75]]),
  ...row(5, 0, [['ctrl', 1.25], ['super', 1.25], ['alt', 1.25], ['', 6.25], ['alt', 1.25], ['fn', 1.25, 'fn'], ['menu', 1.25], ['ctrl', 1.25]]),
  ...row(1, NAV_X, [['ins', 1, 'insert'], ['home', 1, 'home'], ['pg up', 1, 'page-up']]),
  ...row(2, NAV_X, [['del', 1, 'delete'], ['end', 1, 'end'], ['pg dn', 1, 'page-down']]),
  ...row(4, NAV_X + 1, chars(':up')),
  ...row(5, NAV_X, chars(':left :down :right')),
  ...row(1, PAD_X, [[':numlock'], ['/'], ['*'], ['−']]),
  ...row(2, PAD_X, [['7~home'], ['8~:up'], ['9~pg up']]), tall(PAD_X + 3, 2, '+'),
  ...row(3, PAD_X, [['4~:left'], ['5'], ['6~:right']]),
  ...row(4, PAD_X, [['1~end'], ['2~:down'], ['3~pg dn']]), { ...tall(PAD_X + 3, 4, 'enter'), sub: '=' },
  ...row(5, PAD_X, [['0~ins', 2], ['.~del']])
];

/** The lighter keys of the two-tone board: F1-F4, F9-F12, the typing block and the number pad's digits. */
function shadeOf({ x, y, id, legend }: Key): 'cap' | 'cap dark' {
  const mid = y === 0
    ? /^f([1-4]|9|1[0-2])$/.test(id ?? '')
    : x < 15 ? y < 5 && !legend.startsWith(':') : x >= PAD_X && /^[0-9.]$/.test(legend);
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
  const name = text.slice(1);
  return (
    <svg className={FILLED.has(name) ? `${className} filled` : className} viewBox="0 0 24 24" aria-hidden="true">
      <path d={ICONS[name]} />
    </svg>
  );
}

function legendOf(key: Key): ReactNode {
  if (!key.legend) return <span className="dash" />;
  const parts = (
    <>
      {legendPart(key.legend, `legend ${key.kind}`)}
      {key.sub && legendPart(key.sub, 'legend sub')}
    </>
  );
  if (key.h > 1) return <span className="tall">{parts}</span>;
  // Easy-Switch prints its number beside the devices; F, J and the pad's 5 carry a homing bar.
  if (key.sub === ':devices') return <span className="pair">{parts}</span>;
  if (key.legend === 'F' || key.legend === 'J' || (key.legend === '5' && key.x >= PAD_X)) return <>{parts}<span className="homing" /></>;
  return parts;
}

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
