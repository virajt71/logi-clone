import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react';
import { RING_WINDOW } from '../../../shared/ring/bridge';
import { bubblePlace, labelPlace } from '../../../shared/ring/layout';
import { ringToShow, useRing } from '../../store/ring';
import { ActionIcon } from '../ring/ActionIcon';
import { t } from '../../i18n';

/** From docs/reference/popup-ring.spec.json (marked "assumed" there). */
const CLOSE_MS = 90;

/** The ring that opens at the cursor: see `ringToShow`. */
export function RingPopup() {
  // What was pressed and what was in front when it was; kept as it was should the ring switch adapting off.
  const [opened] = useState(() => {
    const query = new URLSearchParams(window.location.search);
    return ringToShow(useRing.getState(), query.get('link'), query.get('app'))?.id;
  });
  const slots = useRing((s) => s.profiles.find((p) => p.id === opened)?.slots ?? []);
  const [current, setCurrent] = useState<number | null>(null);
  const [picked, setPicked] = useState(false);
  const [closing, setClosing] = useState(false);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const filled = slots.flatMap((a, i) => (a ? [i] : []));
  const scale = window.innerWidth / RING_WINDOW.width;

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

  // No message on picking: the ring just goes, and the item runs.
  const choose = (action: string) => {
    setPicked(true);
    // A setting of the ring's own, so there is nothing for the app to run.
    if (action === 'Adapt to App On/Off') {
      useRing.setState((s) => ({ adaptToApp: !s.adaptToApp }));
      return close();
    }
    const bridge = window.ringBridge;
    if (!bridge) return close();
    // The app closes the ring itself before it runs the item; one it cannot run is closed here.
    void bridge.run(action).then((ran) => { if (!ran) close(); });
  };

  const chosen = !picked && current !== null ? slots[current] : null;
  const label = chosen ? labelPlace(current!) : null;

  return (
    <main className={closing ? 'ring-popup closing' : 'ring-popup'} style={{ '--scale': scale } as CSSProperties}
      onClick={(e) => { if (e.target === e.currentTarget) close(); }}>
      <div className="bubbles" dir="ltr" role="menu" aria-label={t('Actions Ring')}>
        {slots.map((action, i) => {
          const style = bubblePlace(i);
          return action ? (
            <button key={i} ref={(b) => { buttons.current[i] = b; }} role="menuitem" className="bubble" style={style} aria-label={t(action)}
              onClick={() => choose(action)} onFocus={() => setCurrent(i)} onMouseEnter={() => setCurrent(i)}>
              <ActionIcon name={action} />
            </button>
          ) : <span key={i} className="bubble empty" style={style} />;
        })}
        <button className="bubble-center" aria-label={t('Close the ring')} onClick={close}>
          {/* A dark edge under a light stroke, so the X reads on any background without a disc behind it. */}
          <svg viewBox="0 0 28 28" aria-hidden="true">
            <path className="edge" d="M7 7l14 14M21 7L7 21" />
            <path d="M7 7l14 14M21 7L7 21" />
          </svg>
        </button>
        {label && (
          // A name with a slash may break after it rather than inside a word.
          <output className="ring-label" style={{ left: label.left, top: label.top, transform: `translate(${label.x * 100}%, ${label.y * 100}%)` }}>
            {t(chosen!).replace('/', '/\u200B')}
          </output>
        )}
      </div>
    </main>
  );
}
