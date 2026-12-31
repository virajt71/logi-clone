import { useEffect, useLayoutEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { t } from '../i18n';
import { useDeviceSettings } from '../store/deviceSettings';
import { backTour, chapterProgress, finishTour, nextTour, tourSteps, useTour, type TourStep } from '../store/tour';
import { DeviceArt, Icons } from './art';
import { placeCard } from './tourPlace';
import { useEscape } from './useEscape';

type Spot = { left: number; top: number; width: number; height: number };

const line = (d: ReactNode) => (
  <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{d}</svg>
);
const ICONS: Record<NonNullable<TourStep['icon']>, ReactNode> = {
  devices: Icons.grid,
  mouse: line(<><rect x="6" y="3" width="12" height="18" rx="6" /><path d="M12 7v4" /></>),
  keyboard: line(<><rect x="2" y="6" width="20" height="12" rx="2" /><path d="M6 10h.01M10 10h.01M14 10h.01M18 10h.01M8 14h8" /></>),
  flow: line(<><rect x="2" y="5" width="9" height="8" rx="1" /><rect x="13" y="11" width="9" height="8" rx="1" /><path d="M14 6h4v3M10 18H6v-3" /></>),
  ring: Icons.actionsRing
};

/** One rectangle around every part a step names, kept inside the window so that its outline shows. */
function lit(selector: string | undefined, view: { width: number; height: number }): Spot | null {
  const boxes = selector ? [...document.querySelectorAll(selector)].map((e) => e.getBoundingClientRect()).filter((r) => r.width && r.height) : [];
  if (!boxes.length) return null;
  const left = Math.max(4, Math.min(...boxes.map((r) => r.left)) - 8);
  const top = Math.max(4, Math.min(...boxes.map((r) => r.top)) - 8);
  return {
    left, top,
    width: Math.min(view.width - 4, Math.max(...boxes.map((r) => r.right)) + 8) - left,
    height: Math.min(view.height - 4, Math.max(...boxes.map((r) => r.bottom)) + 8) - top
  };
}

/** Where the small pointer sits on the card's edge, level with the middle of what it points at. */
function pointer(spot: Spot, at: { left: number; top: number }, size: { width: number; height: number }, side: string): CSSProperties {
  const along = (middle: number, length: number) => Math.max(24, Math.min(middle, length - 36));
  return side === 'right' || side === 'left'
    ? { top: along(spot.top + spot.height / 2 - at.top - 6, size.height), [side === 'right' ? 'left' : 'right']: -7 }
    : { left: along(spot.left + spot.width / 2 - at.left - 6, size.width), [side === 'under' ? 'top' : 'bottom']: -7 };
}

/** Dims the window, leaves the part a step is about lit, and explains it on a card beside it. */
export function Tour() {
  const index = useTour((s) => s.step);
  const removed = useDeviceSettings((s) => s.removed);
  const steps = tourSteps(removed);
  const step = index === null ? undefined : steps[index];
  const card = useRef<HTMLDivElement>(null);
  const forward = useRef<HTMLButtonElement>(null);
  const [spot, setSpot] = useState<Spot | null>(null);
  const [at, setAt] = useState<{ left: number; top: number; arrow?: CSSProperties } | null>(null);
  useEscape(!!step, finishTour);

  useEffect(() => {
    if (index === null) return;
    const onKey = (e: KeyboardEvent) => {
      // The arrows stop at the finish panel, which offers its own choices.
      // Right to left, onwards is to the left.
      const rtl = document.documentElement.dir === 'rtl';
      if (e.key === (rtl ? 'ArrowLeft' : 'ArrowRight') && index < tourSteps(useDeviceSettings.getState().removed).length - 1) nextTour();
      else if (e.key === (rtl ? 'ArrowRight' : 'ArrowLeft')) backTour();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [index]);

  // Only once the card is placed: a hidden button cannot take the focus.
  const placed = at !== null;
  useEffect(() => { if (placed) forward.current?.focus(); }, [index, placed]);

  const selector = step?.target;
  const words = step?.text;
  useLayoutEffect(() => {
    if (index === null || !card.current) return;
    const element = card.current;
    const measure = () => {
      const view = { width: window.innerWidth, height: window.innerHeight };
      const next = lit(selector, view);
      const size = { width: element.offsetWidth, height: element.offsetHeight };
      const { left, top, side } = placeCard(next, size, view);
      setSpot(next);
      setAt({ left, top, arrow: next && side ? pointer(next, { left, top }, size, side) : undefined });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    if (selector) document.querySelectorAll(selector).forEach((e) => observer.observe(e));
    window.addEventListener('resize', measure);
    return () => { observer.disconnect(); window.removeEventListener('resize', measure); };
  }, [index, selector, words]);

  if (index === null || !step) return null;
  const { chapters, current } = chapterProgress(steps, index);
  const dialog = {
    ref: card, role: 'dialog', 'aria-modal': true, 'aria-labelledby': 'tour-title', 'aria-describedby': 'tour-text',
    style: at ? { left: at.left, top: at.top } : { left: 0, top: 0, visibility: 'hidden' as const }
  };

  return (
    <div className={spot ? 'tour' : 'tour dimmed'}>
      {spot && <div className="tour-spot" style={spot} />}
      {step.kind === 'welcome' && (
        <div key="welcome" {...dialog} className="tour-card tour-welcome">
          <div className="tour-intro">
            <h2 id="tour-title">{t(step.title)}</h2>
            <p id="tour-text">{t(step.text)}</p>
            <ul>
              {!removed.includes('mouse') && <li><span className="tour-icon">{ICONS.mouse}</span><span><strong>{t('Mouse')}</strong><small>{t('Buttons, scrolling and per-app profiles')}</small></span></li>}
              {!removed.includes('keyboard') && <li><span className="tour-icon">{ICONS.keyboard}</span><span><strong>{t('Keyboard')}</strong><small>{t('Keys, backlighting and Easy-Switch')}</small></span></li>}
              <li><span className="tour-icon">{ICONS.flow}</span><span><strong>{t('Flow and Actions Ring')}</strong><small>{t('Up to three computers, one shortcut ring')}</small></span></li>
            </ul>
            <div className="tour-actions">
              <button ref={forward} className="primary" onClick={nextTour}>{t('Take the tour')}</button>
              <button onClick={() => finishTour()}>{t('Skip for now')}</button>
              <small>{t('About 1 minute')}</small>
            </div>
          </div>
          <div className="tour-art" aria-hidden="true">
            {!removed.includes('mouse') && <div className="tour-mouse"><DeviceArt id="mouse" /></div>}
            {!removed.includes('keyboard') && <div className="tour-keyboard"><DeviceArt id="keyboard" /></div>}
          </div>
        </div>
      )}
      {step.kind === 'finish' && (
        <div key="finish" {...dialog} className="tour-card tour-finish">
          <span className="tour-done" aria-hidden="true">{line(<path d="M20 6 9 17l-5-5" />)}</span>
          <h2 id="tour-title">{t(step.title)}</h2>
          <p id="tour-text">{t(step.text)}</p>
          <div className="tour-tiles">
            {!removed.includes('mouse') && (
              <>
                <button onClick={() => finishTour({ id: 'mouse', section: 'BUTTONS' })}>{ICONS.mouse}<strong>{t('Mouse buttons')}</strong><small>{t('Give a button a new job')}</small></button>
                <button onClick={() => finishTour({ id: 'mouse', section: 'FLOW' })}>{ICONS.flow}<strong>{t('Pair a computer')}</strong><small>{t('Move between screens')}</small></button>
              </>
            )}
            <button onClick={() => finishTour({ id: 'actions-ring' })}>{ICONS.ring}<strong>{t('Actions Ring')}</strong><small>{t('Set its shortcut')}</small></button>
          </div>
          <div className="tour-actions">
            <button onClick={backTour}>{t('Back')}</button>
            <button ref={forward} className="primary" onClick={() => finishTour()}>{t('Done')}</button>
          </div>
          <small>{t('Replay any time: Settings → Show the tour')}</small>
        </div>
      )}
      {!step.kind && current && (
        <div key="step" {...dialog} className={step.wide ? 'tour-card wide' : 'tour-card'}>
          {at?.arrow && <span className="tour-pointer" style={at.arrow} />}
          <header>
            <span className="tour-icon">{ICONS[step.icon!]}</span>
            <div>
              <small>{t('{chapter} · {n} of {total}', { chapter: t(current.name), n: current.n, total: current.total })}</small>
              <h2 id="tour-title">{t(step.title)}</h2>
            </div>
            <button className="icon" aria-label={t('Skip the tour')} title={t('Skip the tour')} onClick={() => finishTour()}>✕</button>
          </header>
          <p id="tour-text">{t(step.text)}</p>
          <ol className="tour-progress" aria-label={t('Tour progress')}>
            {chapters.map((c) => (
              <li key={c.name} aria-current={c.name === current.name ? 'step' : undefined}><i><b style={{ width: `${c.fill}%` }} /></i>{t(c.name)}</li>
            ))}
          </ol>
          <div className="tour-actions">
            <small>{t('← → move · Esc skip')}</small>
            <button onClick={backTour}>{t('Back')}</button>
            <button ref={forward} className="primary" onClick={nextTour}>{t('Continue')}</button>
          </div>
        </div>
      )}
    </div>
  );
}
