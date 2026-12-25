import { useEffect, useState } from 'react';
import { DeviceArt } from '../../components/art';
import { Radios, Slider, Toggle } from '../../components/controls';
import { calloutLines, PANEL_TITLES, update, usePointScroll, type PanelId } from '../../store/pointScroll';

const PANELS: PanelId[] = ['scroll', 'thumb', 'pointer'];

export function PointScrollScreen() {
  const settings = usePointScroll();
  const [open, setOpen] = useState<PanelId | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(null); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open]);

  return (
    <div className="point-scroll">
      <div className="stage-wrap">
        <div className="stage">
          <DeviceArt id="mouse" />
          {PANELS.map((id) => <span key={`dot-${id}`} className={`dot ${id}`} />)}
          {PANELS.map((id) => (
            <button key={id} className={`callout ${id}`} aria-expanded={open === id} onClick={() => setOpen(id)}>
              <strong>{PANEL_TITLES[id]}</strong>
              {calloutLines(id, settings).map((line) => <span key={line}>{line}</span>)}
            </button>
          ))}
        </div>
      </div>
      {open && (
        <section className="panel" aria-labelledby="panel-title">
          <header>
            <h2 id="panel-title">{PANEL_TITLES[open]}</h2>
            <button className="bare" aria-label="Close panel" onClick={() => setOpen(null)}>✕</button>
          </header>
          <div className="panel-body">
            {open === 'scroll' && (
              <>
                <Radios name="scroll-direction" legend="Scroll direction" options={['Inverted', 'Standard'] as const}
                  value={settings.scrollDirection} onChange={(scrollDirection) => update({ scrollDirection })} />
                <Toggle label="Smooth scrolling" checked={settings.smoothScrolling} onChange={(smoothScrolling) => update({ smoothScrolling })} />
                <p>With smooth scrolling, web pages glide across your screen smoothly making it easy to read and navigate them.</p>
                <Toggle label="SmartShift" checked={settings.smartShift} onChange={(smartShift) => update({ smartShift })} />
                <p>Automatically switches the scroll wheel from line-by-line scrolling to hyper-fast scrolling when you scroll faster.</p>
                {settings.smartShift
                  ? <Slider label="SENSITIVITY VALUE" value={settings.sensitivity} onChange={(sensitivity) => update({ sensitivity })} />
                  : <Radios name="scroll-mode" legend="SCROLL MODE" options={['Free spin', 'Ratchet'] as const}
                      value={settings.scrollMode} onChange={(scrollMode) => update({ scrollMode })} />}
              </>
            )}
            {open === 'thumb' && (
              <>
                <Slider label="Speed" value={settings.thumbSpeed} onChange={(thumbSpeed) => update({ thumbSpeed })} />
                <Radios name="thumb-direction" legend="Scroll direction" options={['Default', 'Inverted'] as const}
                  value={settings.thumbDirection} onChange={(thumbDirection) => update({ thumbDirection })} />
              </>
            )}
            {open === 'pointer' && (
              <Slider label="Pointer speed" value={settings.pointerSpeed} onChange={(pointerSpeed) => update({ pointerSpeed })} />
            )}
          </div>
        </section>
      )}
    </div>
  );
}
