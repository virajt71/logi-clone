import { useEffect, useRef, useState } from 'react';
import { calloutStyle, dotStyle } from '../../components/hotspots';
import { MouseAngled, type Hotspot } from '../../components/MouseArt';
import { Radios, Slider, Toggle } from '../../components/controls';
import { calloutLines, PANEL_TITLES, pointScrollApps, settingsOf, update, usePointScroll, type PanelId } from '../../store/pointScroll';
import { GLOBAL } from '../../store/profiles';
import { AppTabs, SelectApplications } from './AppProfiles';

const PANELS: PanelId[] = ['scroll', 'thumb', 'pointer'];
const PLACES: Record<PanelId, [Hotspot, 'left' | 'right']> = {
  scroll: ['wheel', 'right'], thumb: ['thumbwheel', 'left'], pointer: ['pointer', 'right']
};

export function PointScrollScreen() {
  const state = usePointScroll();
  const [profile, setProfile] = useState(GLOBAL);
  const [open, setOpen] = useState<PanelId | 'apps' | null>(null);
  const [ticked, setTicked] = useState<string[]>([]);
  const done = useRef<HTMLDialogElement>(null);
  const settings = settingsOf(state, profile);
  const set = (patch: Parameters<typeof update>[1]) => update(profile, patch);
  const close = () => { setOpen(null); setTicked([]); };

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="point-scroll">
      <div className="stage-wrap tabbed">
        <AppTabs store={pointScrollApps} profile={profile} preview={ticked} adding={open === 'apps'} onAdd={() => setOpen('apps')}
          onSelect={(p) => { setProfile(p); close(); }} />
        <div className="stage">
          <MouseAngled />
          {PANELS.map((id) => <span key={`dot-${id}`} className="dot" style={dotStyle(PLACES[id][0])} />)}
          {PANELS.map((id) => (
            <button key={id} className="callout" style={calloutStyle(...PLACES[id])} aria-expanded={open === id} onClick={() => { setTicked([]); setOpen(id); }}>
              <strong>{PANEL_TITLES[id]}</strong>
              {calloutLines(id, settings).map((line) => <span key={line}>{line}</span>)}
            </button>
          ))}
        </div>
      </div>
      {open && (
        <section className="panel" aria-labelledby="panel-title">
          <header>
            <h2 id="panel-title">{open === 'apps' ? 'Select Applications' : PANEL_TITLES[open]}</h2>
            <button className="bare" aria-label="Close panel" onClick={close}>✕</button>
          </header>
          <div className="panel-body">
            {open === 'apps' && (
              <SelectApplications store={pointScrollApps} ticked={ticked} onTick={setTicked} onDiscard={close}
                onConfirm={() => { pointScrollApps.addApps(ticked); close(); done.current?.showModal(); }} />
            )}
            {open === 'scroll' && (
              <>
                <Radios name="scroll-direction" legend="Scroll direction" options={['Inverted', 'Standard'] as const}
                  value={settings.scrollDirection} onChange={(scrollDirection) => set({ scrollDirection })} />
                <Toggle label="Smooth scrolling" checked={settings.smoothScrolling} onChange={(smoothScrolling) => set({ smoothScrolling })} />
                <p>With smooth scrolling, web pages glide across your screen smoothly making it easy to read and navigate them.</p>
                <Toggle label="SmartShift" checked={settings.smartShift} onChange={(smartShift) => set({ smartShift })} />
                <p>Automatically switches the scroll wheel from line-by-line scrolling to hyper-fast scrolling when you scroll faster.</p>
                {settings.smartShift
                  ? <Slider label="SENSITIVITY VALUE" value={settings.sensitivity} onChange={(sensitivity) => set({ sensitivity })} />
                  : <Radios name="scroll-mode" legend="SCROLL MODE" options={['Free spin', 'Ratchet'] as const}
                      value={settings.scrollMode} onChange={(scrollMode) => set({ scrollMode })} />}
              </>
            )}
            {open === 'thumb' && (
              <>
                <Slider label="Speed" value={settings.thumbSpeed} onChange={(thumbSpeed) => set({ thumbSpeed })} />
                <Radios name="thumb-direction" legend="Scroll direction" options={['Default', 'Inverted'] as const}
                  value={settings.thumbDirection} onChange={(thumbDirection) => set({ thumbDirection })} />
              </>
            )}
            {open === 'pointer' && (
              <Slider label="Pointer speed" value={settings.pointerSpeed} onChange={(pointerSpeed) => set({ pointerSpeed })} />
            )}
          </div>
        </section>
      )}
      <dialog ref={done} aria-labelledby="done-title">
        <h2 id="done-title">Device configured</h2>
        <p>Success! You can now customize the settings for the added applications.</p>
        <form method="dialog"><button className="primary">CONTINUE</button></form>
      </dialog>
    </div>
  );
}
