import { useEffect, useRef, useState } from 'react';
import { DeviceArt } from '../../components/art';
import { CONTROLS, type ControlId } from '../../buttonsData';
import { addApps, assignmentOf, calloutLines, GLOBAL, useButtons } from '../../store/buttons';
import { ActionsPanel } from './ActionsPanel';
import { AppTabs, SelectApplications } from './AppProfiles';

type Panel = ControlId | 'apps' | null;

export function ButtonsScreen() {
  const state = useButtons();
  const [profile, setProfile] = useState(GLOBAL);
  const [panel, setPanel] = useState<Panel>(null);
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
    <div className="point-scroll buttons">
      <div className="stage-wrap">
        <AppTabs profile={profile} preview={ticked} adding={panel === 'apps'} onAdd={() => setPanel('apps')}
          onSelect={(p) => { setProfile(p); close(); }} />
        <div className="stage">
          <DeviceArt id="mouse" />
          {CONTROLS.map((c) => <span key={`dot-${c.id}`} className={`dot ${c.id}`} />)}
          {CONTROLS.map((c) => (
            <button key={c.id} className={`callout ${c.id}`} aria-expanded={panel === c.id}
              onClick={() => { setTicked([]); setPanel(c.id); }}>
              {calloutLines(assignmentOf(state, profile, c.id)).map((line) => <strong key={line}>{line}</strong>)}
              <span>{c.name}</span>
            </button>
          ))}
        </div>
      </div>
      {panel && (
        <section className="panel" aria-labelledby="panel-title">
          <header>
            <h2 id="panel-title">{control ? 'Actions' : 'Select Applications'}</h2>
            <button className="bare" aria-label="Close panel" onClick={close}>✕</button>
          </header>
          <div className="panel-body">
            {control
              ? <ActionsPanel key={`${profile}-${control.id}`} control={control} profile={profile} />
              : <SelectApplications ticked={ticked} onTick={setTicked} onDiscard={close}
                  onConfirm={() => { addApps(ticked); close(); done.current?.showModal(); }} />}
          </div>
        </section>
      )}
      <dialog ref={done} aria-labelledby="done-title">
        <h2 id="done-title">Device configured</h2>
        <p>Success! You can now customize the buttons for the added applications.</p>
        <form method="dialog"><button className="primary">CONTINUE</button></form>
      </dialog>
    </div>
  );
}
