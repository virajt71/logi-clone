import { useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { beside, crossings, settle, shift, type Display, type Point, type Rect } from '../../../shared/flow/layout';
import type { FlowPeer } from '../../../shared/flow/types';

/** Drag another computer to any edge of this one's screens. Lit edges are where the pointer can cross. */
export function ArrangeScreens({ screens, peers, onPlace }: {
  screens: Display[];
  peers: FlowPeer[];
  onPlace: (peerId: string, at: Point) => void;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const [drag, setDrag] = useState<{ id: string; at: Point; from: Point; view: Rect } | null>(null);

  // Each computer goes where it was put, settled again in case either side's monitors have changed.
  const placed: { peer: FlowPeer; at: Point }[] = [];
  for (const peer of peers) {
    if (!peer.screens?.length) continue;
    const others = placed.flatMap((p) => p.peer.screens!.map((s) => shift(s, p.at)));
    placed.push({ peer, at: peer.offset ? settle(screens, peer.screens, peer.offset, others) : beside(screens, peer.screens, others) });
  }
  if (!screens.length) return null;

  const all = [...screens, ...placed.flatMap((p) => p.peer.screens!.map((s) => shift(s, p.at)))];
  const left = Math.min(...all.map((r) => r.x));
  const top = Math.min(...all.map((r) => r.y));
  const width = Math.max(...all.map((r) => r.x + r.width)) - left;
  const height = Math.max(...all.map((r) => r.y + r.height)) - top;
  // Room to drag around; held still while dragging so that the picture does not rescale underneath.
  // Tall enough to stack computers above and below, whatever shape the screens make.
  const wide = Math.max(width * 1.4, height * 3);
  const tall = wide * 0.5;
  const view = drag?.view ?? { x: left + (width - wide) / 2, y: top + (height - tall) / 2, width: wide, height: tall };
  const unit = view.width / 600;

  const where = (e: PointerEvent): Point => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse());
    return { x: p.x, y: p.y };
  };
  const place = (peer: FlowPeer, at: Point) => {
    const others = placed.filter((p) => p.peer.id !== peer.id).flatMap((p) => p.peer.screens!.map((s) => shift(s, p.at)));
    onPlace(peer.id, settle(screens, peer.screens!, at, others));
  };
  const nudge = (e: KeyboardEvent, peer: FlowPeer, at: Point) => {
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (!way) return;
    e.preventDefault();
    // With Shift, jump to that side.
    const step = e.shiftKey ? 100_000 : 100;
    place(peer, { x: e.shiftKey && !way[0] ? at.x : at.x + way[0] * step, y: e.shiftKey && !way[1] ? at.y : at.y + way[1] * step });
  };

  const box = (s: Display, index: number, mine: boolean, owner: string) => (
    <g key={index} className={mine ? 'display mine' : 'display'}>
      <rect x={s.x} y={s.y} width={s.width} height={s.height} rx={4 * unit} strokeWidth={2 * unit} />
      <text x={s.x + s.width / 2} y={s.y + s.height / 2 - 4 * unit} fontSize={11 * unit}>{s.label || `Display ${index + 1}`}</text>
      <text x={s.x + s.width / 2} y={s.y + s.height / 2 + 12 * unit} fontSize={10 * unit} className="size">
        {owner} · {s.width}×{s.height}
      </text>
    </g>
  );

  const name = (s: Display, i: number) => s.label || `Display ${i + 1}`;
  return (
    <div className="arrange">
      <svg ref={svg} viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`} role="group" aria-label="Screen arrangement">
        {screens.map((s, i) => box(s, i, true, 'This computer'))}
        {placed.map(({ peer, at }) => {
          const shown = drag?.id === peer.id ? drag.at : at;
          return (
            <g
              key={peer.id}
              className="peer"
              tabIndex={0}
              role="button"
              aria-label={`${peer.name}: drag, or use the arrow keys, to place it. Shift and an arrow moves it to that side.`}
              onKeyDown={(e) => nudge(e, peer, at)}
              onPointerDown={(e) => {
                e.currentTarget.setPointerCapture(e.pointerId);
                const p = where(e);
                setDrag({ id: peer.id, at, from: { x: p.x - at.x, y: p.y - at.y }, view });
              }}
              onPointerMove={(e) => {
                if (drag?.id !== peer.id) return;
                const p = where(e);
                setDrag({ ...drag, at: { x: p.x - drag.from.x, y: p.y - drag.from.y } });
              }}
              onPointerUp={() => {
                if (drag?.id !== peer.id) return;
                setDrag(null);
                place(peer, drag.at);
              }}
              onPointerCancel={() => setDrag(null)}
            >
              {peer.screens!.map((s, i) => box(shift(s, shown), i, false, peer.name))}
            </g>
          );
        })}
        {!drag && placed.flatMap(({ peer, at }) => crossings(screens, peer.screens!, at).map((c) => {
          const s = screens[c.local];
          const across = c.side === 'top' || c.side === 'bottom';
          const edge = c.side === 'top' ? s.y : c.side === 'bottom' ? s.y + s.height : c.side === 'left' ? s.x : s.x + s.width;
          return (
            <line
              key={`${peer.id}-${c.local}-${c.remote}-${c.side}`}
              className="crossing"
              strokeWidth={6 * unit}
              x1={across ? c.from : edge}
              x2={across ? c.to : edge}
              y1={across ? edge : c.from}
              y2={across ? edge : c.to}
            />
          );
        }))}
      </svg>
      <ul className="crossings">
        {placed.flatMap(({ peer, at }) => crossings(screens, peer.screens!, at).map((c) => (
          <li key={`${peer.id}-${c.local}-${c.remote}-${c.side}`}>
            {c.side[0].toUpperCase() + c.side.slice(1)} edge of {name(screens[c.local], c.local)} leads to {peer.name}
            {peer.screens!.length > 1 ? ` (${name(peer.screens![c.remote], c.remote)})` : ''}
          </li>
        )))}
      </ul>
    </div>
  );
}
