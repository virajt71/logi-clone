import type { ReactNode } from 'react';

/** An original full-size layout with its legends, in key units. Not traced from Logitech art. */
type Kind = 'letter' | 'mod';
export interface Key {
  x: number;
  y: number;
  w: number;
  h: number;
  /** Set for keys a screen may make interactive or outline. */
  id?: string;
  legend: string;
  kind: Kind;
}

/** Line icons for keys whose legend is a symbol, on a 24 x 24 grid. */
const ICONS: Record<string, string> = {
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

/** Lays cells left to right. A legend starting with ':' names an icon. */
function row(y: number, x: number, cells: Cell[]): Key[] {
  return cells.map(([legend, w = 1, id]) => {
    const key: Key = { x, y, w, h: 1, id, legend, kind: legend.length > 2 || legend.startsWith(':') ? 'mod' : 'letter' };
    x += w;
    return key;
  });
}
const chars = (text: string): Cell[] => text.split(' ').map((c) => [c]);
const F = 15 / 14;
const F_ICONS = ['dim', 'bright', 'tasks', 'bell', 'mic', 'emoji', 'micoff', 'prev', 'play', 'next', 'mute', 'voldown'];
const tall = (x: number, y: number, legend: string): Key => ({ x, y, w: 1, h: 2, legend, kind: 'mod' });

export const LAYOUT: readonly Key[] = [
  ...row(0, 0, [['esc', F], ...F_ICONS.map((icon, i): Cell => [`:${icon}`, F, `f${i + 1}`]), [':light', F, 'light']]),
  ...row(0, 15.25, [['1', 1, 'switch1'], ['2', 1, 'switch2'], ['3', 1, 'switch3']]),
  ...row(0, 18.5, [[':calc', 1, 'top1'], [':shot', 1, 'top2'], [':menu', 1, 'top3'], [':lock', 1, 'top4']]),
  ...row(1.25, 0, [...chars('` 1 2 3 4 5 6 7 8 9 0 - ='), ['backspace', 2]]),
  ...row(2.25, 0, [['tab', 1.5], ...chars('Q W E R T Y U I O P [ ]'), ['\\', 1.5]]),
  ...row(3.25, 0, [['caps lock', 1.75], ...chars("A S D F G H J K L ; '"), ['enter', 2.25]]),
  ...row(4.25, 0, [['shift', 2.25], ...chars('Z X C V B N M , . /'), ['shift', 2.75]]),
  ...row(5.25, 0, [['ctrl', 1.25], ['super', 1.25], ['alt', 1.25], ['', 6.25], ['alt', 1.25], ['fn', 1.25, 'fn'], ['menu', 1.25], ['ctrl', 1.25]]),
  ...row(1.25, 15.25, [['ins', 1, 'insert'], ['home', 1, 'home'], ['pg up', 1, 'page-up']]),
  ...row(2.25, 15.25, [['del', 1, 'delete'], ['end', 1, 'end'], ['pg dn', 1, 'page-down']]),
  ...row(4.25, 16.25, chars('↑')),
  ...row(5.25, 15.25, chars('← ↓ →')),
  ...row(1.25, 18.5, [['num'], ['/'], ['*'], ['−']]),
  ...row(2.25, 18.5, chars('7 8 9')), tall(21.5, 2.25, '+'),
  ...row(3.25, 18.5, chars('4 5 6')),
  ...row(4.25, 18.5, chars('1 2 3')), tall(21.5, 4.25, 'enter'),
  ...row(5.25, 18.5, [['0', 2], ['.']])
];

const W = 22.9;
/** A bar above the keys, as on the real board. */
const TOP = 0.6;
const H = 6.65 + TOP;
const place = ({ x, y, w, h }: Key) => ({
  left: `${((x + 0.2) / W) * 100}%`,
  top: `${((y + TOP + 0.2) / H) * 100}%`,
  width: `${((w - 0.08) / W) * 100}%`,
  height: `${((h - 0.08) / H) * 100}%`
});

function legendOf(key: Key): ReactNode {
  if (!key.legend.startsWith(':')) return <span className={`legend ${key.kind}`}>{key.legend}</span>;
  return (
    <svg className="legend" viewBox="0 0 24 24" aria-hidden="true"><path d={ICONS[key.legend.slice(1)]} /></svg>
  );
}

/** `render` turns a named key into something interactive (return null to leave it as drawn). */
export function Keyboard({ render, outlined = [], children }:
  { render?(id: string, style: object, legend: ReactNode): ReactNode; outlined?: string[]; children?: ReactNode }) {
  return (
    <span className="keyboard-board art keyboard">
      <span className="board-bar" aria-hidden="true" />
      {LAYOUT.map((key, i) => {
        const custom = key.id && render ? render(key.id, place(key), legendOf(key)) : null;
        if (custom) return custom;
        const shade = key.kind === 'mod' ? 'cap dark' : 'cap';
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
