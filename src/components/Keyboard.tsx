import type { ReactNode } from 'react';

/** Placeholder full-size layout, in key units on a 22.9 x 6.5 board. Not traced from Logitech art. */
type Spec = [x: number, y: number, w: number, h: number, id?: string];

const row = (y: number, x: number, widths: number[], h = 1): Spec[] =>
  widths.map((w) => { const spec: Spec = [x, y, w, h]; x += w; return spec; });
const ids = (y: number, x: number, step: number, w: number, names: string[]): Spec[] =>
  names.map((id, i) => [x + i * step, y, w, 1, id]);

const F = 15 / 14;
const LAYOUT: Spec[] = [
  [0, 0, F, 1], ...ids(0, F, F, F, Array.from({ length: 12 }, (_, i) => `f${i + 1}`)), [13 * F, 0, F, 1, 'light'],
  ...ids(0, 15.25, 1, 1, ['switch1', 'switch2', 'switch3']),
  ...ids(0, 18.5, 1, 1, ['top1', 'top2', 'top3', 'top4']),
  ...row(1.25, 0, [...Array(13).fill(1), 2]),
  ...row(2.25, 0, [1.5, ...Array(12).fill(1), 1.5]),
  ...row(3.25, 0, [1.75, ...Array(11).fill(1), 2.25]),
  ...row(4.25, 0, [2.25, ...Array(10).fill(1), 2.75]),
  ...row(5.25, 0, [1.25, 1.25, 1.25, 6.25, 1.25]), [12.25, 5.25, 1.25, 1, 'fn'], ...row(5.25, 13.5, [1.25, 1.25]),
  ...ids(1.25, 15.25, 1, 1, ['insert', 'home', 'page-up']),
  ...ids(2.25, 15.25, 1, 1, ['delete', 'end', 'page-down']),
  [16.25, 4.25, 1, 1], ...row(5.25, 15.25, [1, 1, 1]),
  ...row(1.25, 18.5, [1, 1, 1, 1]), ...row(2.25, 18.5, [1, 1, 1]), [21.5, 2.25, 1, 2],
  ...row(3.25, 18.5, [1, 1, 1]), ...row(4.25, 18.5, [1, 1, 1]), [21.5, 4.25, 1, 2], ...row(5.25, 18.5, [2, 1])
];

const W = 22.9;
const H = 6.65;
const place = ([x, y, w, h]: Spec) => ({
  left: `${((x + 0.2) / W) * 100}%`,
  top: `${((y + 0.2) / H) * 100}%`,
  width: `${((w - 0.08) / W) * 100}%`,
  height: `${((h - 0.08) / H) * 100}%`
});

/** `render` turns a named key into something interactive; other keys are decoration. */
export function Keyboard({ render, outlined = [], children }:
  { render?(id: string, style: object): ReactNode; outlined?: string[]; children?: ReactNode }) {
  return (
    <div className="keyboard-board">
      {LAYOUT.map((spec, i) => {
        const id = spec[4];
        const interactive = id && render && id !== 'light' && id !== 'fn';
        if (interactive) return render(id, place(spec));
        return <span key={i} className={id && outlined.includes(id) ? 'cap outlined' : 'cap'} style={place(spec)} />;
      })}
      {children}
    </div>
  );
}
