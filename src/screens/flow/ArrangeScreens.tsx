import { useEffect, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactNode } from 'react';
import { isUpright, origin, reshaped, snap, turn, type Monitor, type Rotation } from '../../../shared/flow/arrange';
import { beside, crossings, settle, shift, type Display, type Point, type Rect } from '../../../shared/flow/layout';
import type { Arrangement, FlowPeer, FlowSnapshot } from '../../../shared/flow/types';
import { Confirm } from '../../components/Confirm';
import { t } from '../../i18n';

const ARROWS = { left: '←', right: '→', top: '↑', bottom: '↓' } as const;

/** One screen on the board, placed in this computer's coordinates. */
interface Item extends Rect {
  key: string;
  /** "" for this computer, else the other computer's id. */
  owner: string;
  /** The system's name for the monitor; absent where the computer does not let it be moved. */
  id?: string;
  rot: Rotation;
  title: string;
  tone: 'mine' | 'other' | 'off';
}

/**
 * Every computer's screens on one board. Drag one to move it; click it to turn it. Where a computer lets its
 * monitors be moved, the change is written to its own display settings and must then be kept. Elsewhere the
 * whole computer is dragged, which only says where the pointer crosses. `notice` takes the place of the
 * status line.
 */
export function ArrangeScreens({ name, screens, monitors, peers, enabled, notice, arranging, onArrange, onKeep, onRevert }: {
  name: string;
  screens: Display[];
  monitors: FlowSnapshot['monitors'];
  peers: FlowPeer[];
  enabled: boolean;
  notice?: ReactNode;
  arranging: FlowSnapshot['arranging'];
  onArrange: (plan: Arrangement) => Promise<string | null>;
  onKeep: () => void;
  onRevert: () => void;
}) {
  const svg = useRef<SVGSVGElement>(null);
  const [draft, setDraft] = useState<Item[] | null>(null);
  const [drag, setDrag] = useState<{ key: string; from: Point; start: Item[]; view: Rect; moved: boolean } | null>(null);
  const [picked, setPicked] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);
  const [failed, setFailed] = useState<string | null>(null);
  const [left, setLeft] = useState(0);
  useEffect(() => {
    if (!arranging) return;
    const tick = () => setLeft(Math.max(0, Math.ceil((arranging.until - Date.now()) / 1000)));
    tick();
    const timer = setInterval(tick, 250);
    return () => clearInterval(timer);
  }, [arranging]);

  // What the computers report now: each goes where it was put, settled again in case monitors have changed.
  type Reported = Display & Partial<Monitor>;
  const mine: Item[] = ((monitors ?? screens) as Reported[]).map((s, i) => ({
    key: `|${s.id ?? i}`, owner: '', id: s.id, rot: s.rot ?? 0,
    x: s.x, y: s.y, width: s.width, height: s.height, title: s.label || t('Display {n}', { n: i + 1 }), tone: 'mine'
  }));
  const placed: { peer: FlowPeer; at: Point }[] = [];
  const theirs: Item[] = [];
  for (const peer of peers) {
    const own: Reported[] | null = peer.connected && peer.monitors ? peer.monitors : peer.screens;
    if (!own?.length) continue;
    const at = peer.offset ? settle(mine, own, peer.offset, theirs) : beside(mine, own, theirs);
    placed.push({ peer, at });
    own.forEach((s, i) => theirs.push({
      key: `${peer.id}|${s.id ?? i}`, owner: peer.id, id: s.id, rot: s.rot ?? 0,
      ...shift({ x: s.x, y: s.y, width: s.width, height: s.height }, at), title: peer.name, tone: peer.connected ? 'other' : 'off'
    }));
  }
  const base = [...mine, ...theirs];
  // A change in what there is makes an unapplied drawing stale.
  const signature = base.map((i) => `${i.key}:${i.width}x${i.height}`).join();
  useEffect(() => { setDraft(null); setPicked(null); }, [signature, arranging]);

  if (!screens.length) return <div className="flow-stage">{notice}</div>;
  const items = draft ?? base;

  const bounds = (list: Rect[]) => {
    const x = Math.min(...list.map((r) => r.x)), y = Math.min(...list.map((r) => r.y));
    return { x, y, width: Math.max(...list.map((r) => r.x + r.width)) - x, height: Math.max(...list.map((r) => r.y + r.height)) - y };
  };
  const all = bounds(items);
  // Room to drag around; held still while dragging so that the picture does not rescale underneath.
  const wide = Math.max(all.width * 1.35, all.height * 3.4);
  const tall = wide * (392 / 912);
  const view = drag?.view ?? { x: all.x + (all.width - wide) / 2, y: all.y + (all.height - tall) / 2, width: wide, height: tall };
  const unit = view.width / 912;

  const where = (e: PointerEvent): Point => {
    const p = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.current!.getScreenCTM()!.inverse());
    return { x: p.x, y: p.y };
  };
  /** A monitor that can be moved goes alone; otherwise its whole computer does. */
  const together = (item: Item, list: Item[]) => (item.id !== undefined ? [item.key] : list.filter((i) => i.owner === item.owner).map((i) => i.key));
  // This computer's screens can be dragged only where they can really be moved.
  const movable = (item: Item) => item.owner !== '' || monitors !== null;
  const settled = (list: Item[], keys: string[]) => {
    const moving = list.filter((i) => keys.includes(i.key));
    const others = list.filter((i) => !keys.includes(i.key));
    if (!others.length) return list;
    let by: Point;
    if (moving.length === 1) {
      const to = snap(moving[0]!, others, 40 * unit);
      by = { x: to.x - moving[0]!.x, y: to.y - moving[0]!.y };
    } else {
      by = settle(others, moving, { x: 0, y: 0 });
    }
    return list.map((i) => (keys.includes(i.key) ? { ...i, ...shift(i, by) } : i));
  };

  const owners = ['', ...placed.map((p) => p.peer.id)];
  const of = (list: Item[], owner: string) => list.filter((i) => i.owner === owner);
  const arrangeable = (list: Item[], owner: string) => of(list, owner).every((i) => i.id !== undefined);
  const named = (i: Item) => ({ ...i, id: i.id ?? i.key });
  const changed = owners.filter((o) => arrangeable(items, o) && reshaped(of(base, o).map(named), of(items, o).map(named)));
  const unplaced = placed.find((p) => p.peer.connected && !p.peer.offset)?.peer;
  const dirty = !arranging && (unplaced !== undefined || (draft !== null && draft.some((i, n) => i.x !== base[n]!.x || i.y !== base[n]!.y || i.rot !== base[n]!.rot)));
  const nameOf = (owner: string) => (owner === '' ? name || t('This computer') : placed.find((p) => p.peer.id === owner)?.peer.name ?? '');

  const apply = async () => {
    setApplying(true);
    setFailed(null);
    const changes: Arrangement['changes'] = {};
    // How far each computer's own coordinates are from the board's, once it has moved what it has to.
    const shiftOf = (owner: string): Point => {
      const now = of(items, owner);
      if (changed.includes(owner)) return origin(now);
      const at = owner === '' ? { x: 0, y: 0 } : placed.find((p) => p.peer.id === owner)!.at;
      const before = of(base, owner)[0]!, after = now[0]!;
      return { x: at.x + after.x - before.x, y: at.y + after.y - before.y };
    };
    for (const owner of changed) {
      const by = shiftOf(owner);
      changes[owner] = of(items, owner).map((i) => ({ id: i.id!, x: Math.round(i.x - by.x), y: Math.round(i.y - by.y), rot: i.rot }));
    }
    const own = shiftOf('');
    const offsets = Object.fromEntries(placed.map(({ peer }) => {
      const by = shiftOf(peer.id);
      return [peer.id, { x: Math.round(by.x - own.x), y: Math.round(by.y - own.y) }];
    }));
    const error = await onArrange({ changes, offsets });
    setApplying(false);
    setFailed(error);
    if (!error) setDraft(null);
  };

  const press = (item: Item) => (e: PointerEvent<SVGGElement>) => {
    if (!movable(item) || arranging) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    setDrag({ key: item.key, from: where(e), start: items, view, moved: false });
    setPicked(item.key);
  };
  const move = (item: Item) => (e: PointerEvent) => {
    if (drag?.key !== item.key) return;
    const p = where(e);
    const by = { x: p.x - drag.from.x, y: p.y - drag.from.y };
    // A click that shakes a little is still a click.
    if (!drag.moved && Math.hypot(by.x, by.y) < 4 * unit) return;
    const keys = together(item, drag.start);
    setDraft(drag.start.map((i) => (keys.includes(i.key) ? { ...i, ...shift(i, by) } : i)));
    if (!drag.moved) setDrag({ ...drag, moved: true });
  };
  const drop = (item: Item) => () => {
    if (drag?.key !== item.key) return;
    setDrag(null);
    if (drag.moved) setDraft(settled(items, together(item, items)));
  };
  const nudge = (item: Item) => (e: KeyboardEvent) => {
    const way = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); setPicked(item.key); return; }
    if (!way || !movable(item) || arranging) return;
    e.preventDefault();
    // With Shift, jump to that side.
    const step = e.shiftKey ? 100_000 : 100;
    const keys = together(item, items);
    setDraft(settled(items.map((i) => (keys.includes(i.key) ? { ...i, x: i.x + way[0]! * step, y: i.y + way[1]! * step } : i)), keys));
  };

  const chosen = items.find((i) => i.key === picked);
  const turnable = chosen?.id !== undefined && !arranging ? chosen : null;
  const rotate = (rot: Rotation) => setDraft(turn(items, items.indexOf(turnable!), rot));

  // Edges are drawn for what is applied, not for what is still being drawn.
  const edges = dirty || drag ? [] : placed.flatMap(({ peer, at }) => crossings(screens, peer.screens ?? [], at).map((c) => {
    const s = screens[c.local]!;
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
  const status = dirty ? null
    : !enabled ? { tone: 'muted', text: t('Flow is off') }
    : offline && !open ? { tone: 'warn', text: t('{name} is offline', { name: offline.name }) }
    : { tone: 'muted', text: t('Drag a screen to move it, or click it to turn it') };

  return (
    <div className="flow-stage">
      <svg ref={svg} direction="ltr" viewBox={`${view.x} ${view.y} ${view.width} ${view.height}`} role="group" aria-label={t('Screen arrangement')}
        onPointerDown={(e) => { if (e.target === e.currentTarget) setPicked(null); }}>
        {items.map((s) => (
          <g key={s.key} className={`display ${s.tone}${movable(s) ? ' peer' : ''}${s.key === picked ? ' picked' : ''}`} tabIndex={0} role="button"
            aria-label={`${s.title}, ${nameOf(s.owner)}, ${Math.round(s.width)} × ${Math.round(s.height)}`}
            onKeyDown={nudge(s)} onPointerDown={press(s)} onPointerMove={move(s)} onPointerUp={drop(s)} onPointerCancel={() => { setDrag(null); setDraft(null); }}>
            <rect x={s.x + 3 * unit} y={s.y + 3 * unit} width={s.width - 6 * unit} height={s.height - 6 * unit} rx={8 * unit} strokeWidth={5 * unit} />
            <text x={s.x + s.width / 2} y={s.y + s.height / 2 - 2 * unit} fontSize={(isUpright(s.rot) ? 12 : 15) * unit} className="title">{s.title}</text>
            <text x={s.x + s.width / 2} y={s.y + s.height / 2 + 18 * unit} fontSize={12 * unit} className="size">
              {s.tone === 'off' ? t('Offline') : `${Math.round(s.width)} × ${Math.round(s.height)}`}
            </text>
          </g>
        ))}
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
      {turnable && (
        <div className="turn-bar">
          <strong><bdi>{turnable.title}</bdi>{turnable.owner !== '' && <> · <bdi dir="ltr">{turnable.width} × {turnable.height}</bdi></>}</strong>
          <div className="segmented" role="radiogroup">
            <button role="radio" aria-checked={!isUpright(turnable.rot)} onClick={() => { if (isUpright(turnable.rot)) rotate(((turnable.rot + 270) % 360) as Rotation); }}>{t('Landscape')}</button>
            <button role="radio" aria-checked={isUpright(turnable.rot)} onClick={() => { if (!isUpright(turnable.rot)) rotate(((turnable.rot + 90) % 360) as Rotation); }}>{t('Portrait')}</button>
          </div>
          <button className="pill" aria-pressed={turnable.rot >= 180} onClick={() => rotate(((turnable.rot + 180) % 360) as Rotation)}>{t('Flip')}</button>
        </div>
      )}
      {notice ?? (failed
        ? <div className="status warn" role="alert">{t(failed)}<button className="icon" aria-label={t('Dismiss')} onClick={() => setFailed(null)}>✕</button></div>
        : status && <div className={`status ${status.tone}`} role="status">{status.text}</div>)}
      {dirty && (
        <div className="apply-bar">
          <span>{changed.length
            ? t('Changes the display settings of {name}', { name: changed.map(nameOf).join(', ') })
            : t('Changes only where the pointer crosses')}</span>
          {draft && <button className="pill" disabled={applying} onClick={() => { setDraft(null); setPicked(null); }}>{t('Undo')}</button>}
          <button className="primary" disabled={applying} onClick={() => void apply()}>{t('Apply')}</button>
        </div>
      )}
      {arranging && (
        <Confirm title={t('Keep this arrangement?')} text={t('The screens go back by themselves in {n} seconds.', { n: left })}
          action={t('Keep')} cancelText={t('Change back')} tone="primary" onConfirm={onKeep} onCancel={onRevert} />
      )}
    </div>
  );
}
