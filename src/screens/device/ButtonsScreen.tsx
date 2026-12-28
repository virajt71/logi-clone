import { useEffect, useRef, useState } from 'react';
import { calloutStyle, dotStyle } from '../../components/hotspots';
import { MouseAngled, type Hotspot } from '../../components/MouseArt';
import { CONTROLS } from '../../../shared/catalog/buttons';
import { calloutLines, GLOBAL, mouseButtons } from '../../store/buttons';
import { useReturnedPlace } from '../../store/ringReturn';
import { ActionsPanel } from './ActionsPanel';
import { AppTabs, SelectApplications } from './AppProfiles';
import { t } from '../../i18n';

type Panel = string | null;

/** Which part of the drawing each control is, and where its callout opens. */
const PLACES: Record<string, [Hotspot, 'left' | 'right' | 'below']> = {
  middle: ['wheel', 'right'], shift: ['shift', 'right'], forward: ['forward', 'left'],
  back: ['back', 'below'], gesture: ['gesture', 'left'], thumbwheel: ['thumbwheel', 'right']
};

export function ButtonsScreen() {
  const state = mouseButtons.use();
  const returned = useReturnedPlace('mouse');
  const [profile, setProfile] = useState(returned?.profile ?? GLOBAL);
  const [panel, setPanel] = useState<Panel>(returned?.control ?? null);
  const [ticked, setTicked] = useState<string[]>([]);
  const done = useRef<HTMLDialogElement>(null);
  const control = CONTROLS.find((c) => c.id === panel);

  const close = () => { setPanel(null); setTicked([]); };
  useEffect(() => {
    if (!panel) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') close(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [panel]);

  return (
    <div className="point-scroll">
      <div className="stage-wrap tabbed">
        <AppTabs store={mouseButtons} profile={profile} preview={ticked} adding={panel === 'apps'} onAdd={() => setPanel('apps')}
          onSelect={(p) => { setProfile(p); close(); }} />
        <div className="stage">
          <MouseAngled />
          {CONTROLS.map((c) => <span key={`dot-${c.id}`} className="dot" style={dotStyle(PLACES[c.id]![0])} />)}
          {CONTROLS.map((c) => (
            <button key={c.id} className="callout" style={calloutStyle(...PLACES[c.id]!)} aria-expanded={panel === c.id}
              onClick={() => { setTicked([]); setPanel(c.id); }}>
              {calloutLines(mouseButtons.assignmentOf(state, profile, c.id)).map((line) => <strong key={line}>{t(line)}</strong>)}
              <span>{t(c.name)}</span>
            </button>
          ))}
        </div>
      </div>
      {panel && (
        <section className="panel" aria-labelledby="panel-title">
          <header>
            <h2 id="panel-title">{t(control ? 'Actions' : 'Select Applications')}</h2>
            <button className="bare" aria-label={t('Close panel')} onClick={close}>✕</button>
          </header>
          <div className="panel-body">
            {control
              ? <ActionsPanel store={mouseButtons} key={`${profile}-${control.id}`} control={control} profile={profile} />
              : <SelectApplications store={mouseButtons} ticked={ticked} onTick={setTicked} onDiscard={close}
                  onConfirm={() => { mouseButtons.addApps(ticked); close(); done.current?.showModal(); }} />}
          </div>
        </section>
      )}
      <dialog ref={done} aria-labelledby="done-title">
        <h2 id="done-title">{t('Device configured')}</h2>
        <p>{t('Success! You can now customize the buttons for the added applications.')}</p>
        <form method="dialog"><button className="primary">{t('CONTINUE')}</button></form>
      </dialog>
    </div>
  );
}
