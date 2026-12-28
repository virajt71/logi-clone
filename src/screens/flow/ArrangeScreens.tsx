import { useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { beside, crossings, settle, shift, type Display, type Point, type Rect } from '../../../shared/flow/layout';
import type { FlowPeer } from '../../../shared/flow/types';
import { t } from '../../i18n';

const ARROWS = { left: '←', right: '→', top: '↑', bottom: '↓' } as const;

/**
 * Drag another computer to any edge of this one's screens. Lit edges are where the pointer can cross; an
 * offline computer's are dashed. `notice` takes the place of the status line, which shows only when something
 * is in the way of crossing.
 */
export function ArrangeScreens({ screens, peers, onPlace, enabled, notice }: {
  screens: Display[];
  peers: FlowPeer[];
  onPlace: (peerId: string, at: Point) => void;
  enabled: boolean;
  notice?: ReactNode;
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
  if (!screens.length) return <div className="flow-stage">{notice}</div>;

  const all = [...screens, ...placed.flatMap((p) => p.peer.screens!.map((s) => shift(s, p.at)))];
  const left = Math.min(...all.map((r) => r.x));
  const top = Math.min(...all.map((r) => r.y));
  const width = Math.max(...all.map((r) => r.x + r.width)) - left;
  const height = Math.max(...all.map((r) => r.y + r.height)) - top;
  // Room to drag around; held still while dragging so that the picture does not rescale underneath.
  // Tall enough to stack computers above and below, whatever shape the screens make.
  const wide = Math.max(width * 1.35, height * 3.4);
  const tall = wide * (392 / 912);
  const view = drag?.view ?? { x: left + (width - wide) / 2, y: top + (height - tall) / 2, width: wide, height: tall };
  const unit = view.width / 912;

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

  const box = (s: Display, index: number, tone: 'mine' | 'other' | 'off', title: string) => (
    <g key={index} className={`display ${tone}`}>
      <rect x={s.x + 3 * unit} y={s.y + 3 * unit} width={s.width - 6 * unit} height={s.height - 6 * unit} rx={8 * unit} strokeWidth={5 * unit} />
      <text x={s.x + s.width / 2} y={s.y + s.height / 2 - 2 * unit} fontSize={15 * unit} className="title">{title}</text>
      <text x={s.x + s.width / 2} y={s.y + s.height / 2 + 18 * unit} fontSize={12 * unit} className="size">
        {tone === 'off' ? t('Offline') : `${s.width} × ${s.height}`}
      </text>
    </g>
  );

  const name = (s: Display, i: number) => s.label || t('Display {n}', { n: i + 1 });
  const edges = drag ? [] : placed.flatMap(({ peer, at }) => crossings(screens, peer.screens!, at).map((c) => {
    const s = screens[c.local];
    const across = c.side === 'top' || c.side === 'bottom';
    const edge = c.side === 'top' ? s.y : c.side === 'bottom' ? s.y + s.height : c.side === 'left' ? s.x : s.x + s.width;
    const middle = (c.from + c.to) / 2;
    return {
      key: `${peer.id}-${c.local}-${c.remote}-${c.side}`,
      side: c.side,
      peer,
      // Placed by hand: until then both computers would guess differently, so nothing crosses.
      live: enabled && peer.connected && peer.offset !== null,
      line: { x1: across ? c.from : edge, x2: across ? c.to : edge, y1: across ? edge : c.from, y2: across ? edge : c.to },
      middle: { x: across ? middle : edge, y: across ? edge : middle }
    };
  }));
  const offline = placed.find((p) => !p.peer.connected)?.peer;
  const open = edges.find((e) => e.live);
  const unplaced = placed.find((p) => p.peer.connected && !p.peer.offset)?.peer;
  const status = !enabled ? { tone: 'muted', text: t('Flow is off. The arrangement and the pairing are kept.') }
    : unplaced ? { tone: 'warn', text: t('Drag {name} once to turn crossing on.', { name: unplaced.name }) }
    : open ? null
    : offline ? { tone: 'warn', text: t('{name} is offline. The pointer stops at the shared edge.', { name: offline.name }) }
    : { tone: 'muted', text: t("A computer's screens appear once it connects.") };

  return (
    <div className="flow-stage">
      <svg ref={svg} viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`} role="group" aria-label={t('Screen arrangement')}>
        {screens.map((s, i) => box(s, i, 'mine', name(s, i)))}
        {placed.map(({ peer, at }) => {
          const shown = drag?.id === peer.id ? drag.at : at;
          return (
            <g
              key={peer.id}
              className="peer"
              tabIndex={0}
              role="button"
              aria-label={t('{name}: drag, or use the arrow keys, to place it. Shift and an arrow moves it to that side.', { name: peer.name })}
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
              {peer.screens!.map((s, i) => box(shift(s, shown), i, peer.connected ? 'other' : 'off', peer.name))}
            </g>
          );
        })}
        {edges.map((e) => (
          <line key={e.key} className={`crossing${e.live ? '' : e.peer.connected ? ' idle' : ' away'}`} strokeWidth={6 * unit}
            strokeDasharray={e.live ? undefined : `${8 * unit} ${7 * unit}`} {...e.line} />
        ))}
        {edges.filter((e) => e.live).map((e) => (
          <g key={e.key} className="arrow" aria-hidden="true">
            <circle cx={e.middle.x} cy={e.middle.y} r={14 * unit} />
            <text x={e.middle.x} y={e.middle.y + 6 * unit} fontSize={17 * unit}>{ARROWS[e.side]}</text>
          </g>
        ))}
      </svg>
      <span className="flow-hint">{t('Drag a screen to any edge')}</span>
      {notice ?? (status && <div className={`status ${status.tone}`} role="status">{status.text}</div>)}
    </div>
  );
}
