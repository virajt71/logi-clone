import { useMemo, type ReactNode } from 'react';
import { altsOf, effectiveLayout, isIso, legendsOf, useKeyboardLayout, useSystemLayout } from '../store/keyboardLayout';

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
  /** A character of the typing layout, never the name of a symbol. */
  printed?: boolean;
  /** A non-Latin layout's own characters, beside the Latin ones in `legend`. */
  native?: string;
  /** What AltGr adds. */
  alt?: string;
}

/** Line icons for keys whose legend is a symbol, on a 24 x 24 grid. */
const ICONS: Record<string, string> = {
  emoji: '',
  calc: '',
  snip: 'M2 8V3h5M11 3h4M2 11v3M2 17v4h4M20 1v6M17 4h6',
  mute: 'M15 9l6 6M21 9l-6 6',
  voldown: 'M16 9a4 4 0 0 1 0 6',
  volup: 'M15 9a4 4 0 0 1 0 6M18 6a8 8 0 0 1 0 12',
  lock: 'M8 11V7a4 4 0 0 1 8 0v1',
  fnlock: 'M8 10V7a4 4 0 0 1 8 0v1',
  sclock: 'M8 10V7a4 4 0 0 1 8 0v1',
  dim: 'M12 9a3 3 0 1 0 .1 0M12 5.5v.5M12 18v.5M5.5 12h.5M18 12h.5M7.5 7.5l.3.3M16.2 16.2l.3.3M7.5 16.5l.3-.3M16.2 7.8l.3-.3',
  bright: 'M12 8a4 4 0 1 0 .1 0M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M5 19l2-2M17 7l2-2',
  kbdim: 'M3 17h18M8 16c0-5 8-5 8 0M12 8v.5M6.5 11l.5.5M17.5 11l-.5.5',
  kbbright: 'M3 18h18M8 17c0-6 8-6 8 0M12 5v4M4.5 9.5l3 2.5M19.5 9.5l-3 2.5M2.5 14.5h3M18.5 14.5h3',
  dictate: 'M10 4a4 4 0 1 0 .1 0M3 21c0-9 14-9 14 0M16 5c2 2 2 5 0 7M19 3c3 3 3 8 0 11',
  micoff: 'M5 6a2.5 2.5 0 0 1 5 0v5a2.5 2.5 0 0 1-5 0zM2 11a5.5 5.5 0 0 0 11 0M7.5 16.5v4M16 8l6 6M22 8l-6 6',
  prev: 'M12 6v12l-9-6zM21 6v12l-9-6z',
  play: 'M3 5l11 7-11 7zM16 5h2.500v14H16zM20.500 5H23v14h-2.500z',
  next: 'M3 6l9 6-9 6zM12 6l9 6-9 6z',
  light: 'M9 18h6M10 21h4M8 9a4 4 0 1 1 8 0c0 3-2 4-2 6h-4c0-2-2-3-2-6z',
  devices: 'M2 7h11v9H2zM1 19h13M16 5h6v14h-6zM18 16h2',
  shot: 'M14 5H3v14h18v-7M10 15l1-4 8-8 3 3-8 8z',
  search: 'M10 4a6 6 0 1 0 .1 0M15 15l6 6',
  menu: 'M4 4h16v16H4zM8 9h8M8 12h8M8 15h8',
  numlock: 'M2 6h9v12H2zM2 6l9 12M11 6L2 18M14 3v18M17.5 12v-2a2 2 0 0 1 4 0v2',
  tab: 'M1 12h19M14 7l6 5-6 5M23 6v12',
  caps: 'M12 2l9 9h-5v5H8v-5H3zM8 19h8v3H8z',
  shift: 'M12 3l9 9h-5v8H8v-8H3z',
  back: 'M23 12H2M8 7l-6 5 6 5',
  enter: 'M21 5v8H4M9 8l-5 5 5 5',
  up: 'M12 8l5 8H7z',
  down: 'M12 16L7 8h10z',
  left: 'M8 12l8-5v10z',
  right: 'M16 12l-8 5V7z'
};

type Cell = [legend: string, width?: number, id?: string];

/** The solid parts of symbols, drawn filled (holes stay open) under any strokes above. */
const SOLID: Record<string, string> = {
  numlock: 'M16 12h7v8h-7z',
  emoji: 'M12 2a10 10 0 1 0 .01 0zM8.5 7a1.4 1.8 0 1 0 .01 0zM15.5 7a1.4 1.8 0 1 0 .01 0zM6 13.5h12c-1 7-11 7-12 0z',
  calc: 'M5 2h14v20H5zM7.5 4.5v3h9v-3zM7.5 10h2v2h-2zM11 10h2v2h-2zM14.5 10h2v2h-2zM7.5 14h2v2h-2zM11 14h2v2h-2zM14.5 14h2v2h-2zM7.5 18h2v2h-2zM11 18h2v2h-2zM14.5 18h2v2h-2z',
  snip: 'M6 10h4l1.5-2.5h4L17 10h5v12H6zM14 12.5a3.5 3.5 0 1 0 .01 0z',
  mute: 'M2 8.5h4l6-5v17l-6-5H2z',
  voldown: 'M3 8.5h4l6-5v17l-6-5H3z',
  volup: 'M2 8.5h4l6-5v17l-6-5H2z',
  lock: 'M4 11h16v11H4z',
  fnlock: 'M3 10h18v13H3zM7 13v7h1.8v-2.6H11v-1.6H8.8v-1.2h2.6V13zM13 15v5h1.7v-3.4h1.4V20h1.7v-5z',
  sclock: 'M3 10h18v13H3zM6.5 12.5h4.5v1.6H8.2v1.3h2.8v5.6H6.5v-1.6h2.8V18H6.5zM13 15h4.5v1.6h-2.8v2.8h2.8V21H13z'
};

/** Symbols printed solid rather than as an outline. */
const FILLED = new Set(['prev', 'play', 'next', 'up', 'down', 'left', 'right']);

/** The long arrows on Backspace and Tab are drawn larger than other symbols. */
const WIDE = new Set(['back', 'tab']);

/** Lays cells left to right. A legend starting with ':' names an icon; '¦' splits off a second legend. */
function row(y: number, x: number, cells: Cell[]): Key[] {
  return cells.map(([text, w = 1, id]) => {
    const [legend = '', sub] = text.split('¦');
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

const US: readonly Key[] = [
  ...row(0, 0, [['esc¦:fnlock'], ...F_ICONS.map((icon, i): Cell => [`:${icon}¦F${i + 1}`, 1, `f${i + 1}`]), [':voldown¦:light', 1, 'light'], [':volup', 1, 'volume-up']]),
  ...row(0, NAV_X, [['1¦:devices', 1, 'switch1'], ['2¦:devices', 1, 'switch2'], ['3¦:devices', 1, 'switch3']]),
  ...row(0, PAD_X, [[':calc', 1, 'top1'], [':shot¦:sclock', 1, 'top2'], [':search¦:menu', 1, 'top3'], [':lock', 1, 'top4']]),
  ...row(1, 0, [...['` ~', '1 !', '2 @', '3 #', '4 $', '5 %', '6 ^', '7 &', '8 *', '9 (', '0 )', '- _', '= +'].map((c): Cell => [c]), [':back', 2]]),
  ...row(2, 0, [[':tab', 1.5], ...chars('Q W E R T Y U I O P'), ['[ {'], ['] }'], ['\\ |', 1.5]]),
  ...row(3, 0, [[':caps', 1.75], ...chars('A S D F G H J K L'), ['; :'], ['\' "'], [':enter', 2.25]]),
  ...row(4, 0, [[':shift', 2.25], ...chars('Z X C V B N M'), [', <'], ['. >'], ['/ ?'], [':shift', 2.75]]),
  ...row(5, 0, [['ctrl', 1.25], ['super', 1.25], ['alt', 1.25], ['', 6.25], ['alt', 1.25], ['fn', 1.25, 'fn'], ['menu', 1.25], ['ctrl', 1.25]]),
  ...row(1, NAV_X, [['ins', 1, 'insert'], ['home', 1, 'home'], ['pg up', 1, 'page-up']]),
  ...row(2, NAV_X, [['del', 1, 'delete'], ['end', 1, 'end'], ['pg dn', 1, 'page-down']]),
  ...row(4, NAV_X + 1, chars(':up')),
  ...row(5, NAV_X, chars(':left :down :right')),
  ...row(1, PAD_X, [[':numlock'], ['/'], ['*'], ['−']]),
  ...row(2, PAD_X, [['7¦home'], ['8¦:up'], ['9¦pg up']]), tall(PAD_X + 3, 2, '+'),
  ...row(3, PAD_X, [['4¦:left'], ['5'], ['6¦:right']]),
  ...row(4, PAD_X, [['1¦end'], ['2¦:down'], ['3¦pg dn']]), { ...tall(PAD_X + 3, 4, 'enter'), sub: '=' },
  ...row(5, PAD_X, [['0¦ins', 2], ['.¦del']])
];

/** A letter or vowel sign of a script other than Latin. */
const isForeign = (text: string) => [...text].some((c) => /[\p{L}\p{M}]/u.test(c) && !/[\p{Script=Latin}\p{Script=Common}]/u.test(c));

/** The US drawing, or the same board showing another layout's characters, with the taller Enter where it has one. */
export function layoutKeys(legends: string[] | null, iso: boolean, alts: string[] | null = null): Key[] {
  // The printing keys of the US drawing, row by row; the last is backslash at the end of the second row.
  const printing = (y: number) => US.filter((k) => k.y === y && k.x < 15 && !k.id && (k.kind === 'letter' && !k.legend.startsWith(':')));
  const rows = [printing(1), printing(2), printing(3), printing(4)];
  const counts = [13, 13, 11, 11];
  const keys = US.filter((k) => !rows.some((r) => r.includes(k)))
    .map((k) => (alts && k.legend === 'alt' && k.x > 5 ? { ...k, legend: 'alt gr' } : k));
  const us = [...rows[0]!, ...rows[1]!, ...rows[2]!].map((k) => k.legend).concat('< >', rows[3]!.map((k) => k.legend));
  const text = legends ?? us;
  // Such a keyboard is printed with both: the Latin character first, the layout's own beside it.
  // A key whose Shift gives a Latin letter, as on the Hebrew board, carries that letter once, as the main legend.
  const both = (own: string, i: number) => {
    const parts = own.split(' ');
    const latin = parts.find((p) => /^\p{Script=Latin}$/u.test(p));
    return { legend: latin ?? us[i]!, native: parts.filter((p) => p !== latin).join(' ') };
  };
  const face = (i: number) => ({ ...(isForeign(text[i]!) ? both(text[i]!, i) : { legend: text[i]! }), alt: alts?.[i], printed: true });
  let next = 0;
  rows.forEach((row, r) => {
    const start = next;
    next += counts[r]!;
    // The last row's first character is the extra key's, which only the taller shape has.
    const first = r === 3 ? start + 1 : start;
    row.forEach((k, n) => {
      if (iso && r === 1 && n === 12) return;
      keys.push({ ...k, ...face(first + n) });
    });
    if (iso && r === 1) keys.push({ x: 1.75 + 11, y: 3, w: 1, h: 1, kind: 'letter', ...face(start + 12) });
    if (iso && r === 3) keys.push({ x: 1.25, y: 4, w: 1, h: 1, kind: 'letter', ...face(start) });
  });
  if (!iso) return keys;
  return keys.filter((k) => !(k.legend === ':enter' && k.y === 3)).map((k) => (k.x === 0 && k.y === 4 ? { ...k, w: 1.25 } : k))
    .concat({ x: 13.75, y: 2, w: 1.25, h: 2, legend: ':enter', kind: 'mod' });
}

export const LAYOUT: readonly Key[] = layoutKeys(null, false);

/** The lighter keys of the two-tone board: F1-F4, F9-F12, the typing block and the number pad's digits. */
function shadeOf({ x, y, h, id, legend, printed }: Key): 'cap' | 'cap dark' {
  const mid = y === 0
    ? /^f([1-4]|9|1[0-2])$/.test(id ?? '')
    : x < 15 ? y < 5 && h === 1 && (printed ? !(x === 0 && y === 1) : !/^[:`]/.test(legend)) : x >= PAD_X && /^[0-9.]$/.test(legend);
  return mid ? 'cap' : 'cap dark';
}

const W = 22.66;
/** The bar above the keys, with the status light. */
const TOP = 0.7;
const H = 6.2 + TOP;
const place = ({ x, y, w, h }: Key) => ({
  left: `${((x + 0.2) / W) * 100}%`,
  top: `${((y + TOP + 0.1) / H) * 100}%`,
  width: `${((w - 0.07) / W) * 100}%`,
  height: `${((h - 0.07) / H) * 100}%`
});

/** Where a named key sits on the drawing, as percentages of it: its middle and its top edge. */
export function keySpot(id: string): { x: number; top: number } | null {
  const key = LAYOUT.find((k) => k.id === id);
  return key ? { x: ((key.x + 0.2 + (key.w - 0.07) / 2) / W) * 100, top: ((key.y + TOP + 0.1) / H) * 100 } : null;
}

function legendPart(text: string, className: string, printed?: boolean): ReactNode {
  if (printed || !text.startsWith(':')) return <span className={className}>{text}</span>;
  const name = text.slice(1);
  return (
    <svg className={[className, FILLED.has(name) && 'filled', WIDE.has(name) && 'wide'].filter(Boolean).join(' ')} viewBox="0 0 24 24" aria-hidden="true">
      {SOLID[name] && <path className="solid" d={SOLID[name]} />}
      <path d={ICONS[name]} />
    </svg>
  );
}

function legendOf(key: Key): ReactNode {
  if (!key.legend) return <span className="dash" />;
  const parts = (
    <>
      {legendPart(key.legend, `legend ${key.kind}`, key.printed)}
      {key.sub && legendPart(key.sub, 'legend sub')}
      {key.native && <span className="legend native">{key.native}</span>}
      {key.alt && <span className="legend alt">{key.alt}</span>}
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
  const choice = useKeyboardLayout((s) => s.id);
  const system = useSystemLayout((s) => s.id);
  const id = effectiveLayout(choice, system);
  const shape = useKeyboardLayout((s) => s.shape);
  const layout = useMemo(() => layoutKeys(legendsOf(id), isIso(id, shape), altsOf(id)), [id, shape]);
  return (
    <span className="keyboard-board art keyboard" dir="ltr">
      <span className="board-bar" aria-hidden="true" />
      {layout.map((key, i) => {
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
