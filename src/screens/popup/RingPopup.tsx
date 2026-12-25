import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { RING_WINDOW } from '../../../shared/ring/bridge';
import { profileOf, useRing } from '../../store/ring';
import { ActionIcon } from '../ring/ActionIcon';

/** Sizes and timings from popup-ring.spec.json (all marked "assumed" there). */
const RADIUS = 92;
const CLOSE_MS = 90;

/** The ring that opens at the cursor. It shows the general profile; choosing runs nothing (actions are mocked). */
export function RingPopup() {
  const slots = useRing((s) => profileOf(s, '')!.slots);
  const [current, setCurrent] = useState<number | null>(null);
  const [chosen, setChosen] = useState<string | null>(null);
  const [closing, setClosing] = useState(false);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const filled = slots.flatMap((a, i) => (a ? [i] : []));
  const scale = window.innerWidth / RING_WINDOW;

  const close = useCallback(() => {
    setClosing(true);
    setTimeout(() => void window.ringBridge?.close(), CLOSE_MS);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return close();
      const step = e.key === 'ArrowRight' || e.key === 'ArrowDown' ? 1 : e.key === 'ArrowLeft' || e.key === 'ArrowUp' ? -1 : 0;
      if (!step || !filled.length) return;
      e.preventDefault();
      const at = current === null ? (step > 0 ? -1 : 0) : filled.indexOf(current);
      buttons.current[filled[(at + step + filled.length) % filled.length]!]?.focus();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [current, filled, close]);

  const choose = (action: string) => {
    setChosen(action);
    setTimeout(close, 600);
  };

  return (
    <main className={closing ? 'ring-popup closing' : 'ring-popup'} style={{ '--scale': scale } as CSSProperties}
      onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="bubbles" role="menu" aria-label="Actions Ring">
        {slots.map((action, i) => {
          const angle = (i * Math.PI) / 4;
          const style = { left: Math.sin(angle) * RADIUS, top: -Math.cos(angle) * RADIUS };
          return action ? (
            <button key={i} ref={(b) => { buttons.current[i] = b; }} role="menuitem" className="bubble" style={style} aria-label={action}
              onClick={() => choose(action)} onFocus={() => setCurrent(i)} onMouseEnter={() => setCurrent(i)}>
              <ActionIcon name={action} />
            </button>
          ) : <span key={i} className="bubble empty" style={style} />;
        })}
        <button className="bubble-center" aria-label="Close the ring" onClick={close}>×</button>
        {(chosen ?? (current !== null && slots[current])) && (
          <output className="ring-label">{chosen ? `✓ ${chosen}` : slots[current!]}</output>
        )}
      </div>
    </main>
  );
}
