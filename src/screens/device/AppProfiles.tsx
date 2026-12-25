import { useEffect, useRef, useState } from 'react';
import { Icons } from '../../components/art';
import { APPS } from '../../buttonsData';
import { GLOBAL, type Assignments } from '../../store/buttons';

export const AppTile = ({ name }: { name: string }) => <span className="app-tile" aria-hidden="true">{name[0]}</span>;

/** Per-application tabs (spec 3.5). `preview` holds apps ticked but not yet confirmed. */
export function AppTabs({ store, profile, preview, adding, onSelect, onAdd }:
  { store: Assignments; profile: string; preview: string[]; adding: boolean; onSelect(p: string): void; onAdd(): void }) {
  const apps = store.use((s) => s.apps);
  const [removing, setRemoving] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (removing) dialog.current?.showModal(); }, [removing]);

  return (
    <div className="app-tabs" aria-label="Profiles">
      <button className="tab" aria-label="Global settings" title="Global settings" aria-current={!adding && profile === GLOBAL}
        onClick={() => onSelect(GLOBAL)}>{Icons.grid}</button>
      {apps.map((a) => (
        <span key={a} className="tab-wrap">
          <button className="tab" aria-label={a} title={a} aria-current={!adding && profile === a} onClick={() => onSelect(a)}>
            <AppTile name={a} />
          </button>
          <button className="remove" aria-label={`Remove ${a}`} onClick={() => setRemoving(a)}>×</button>
        </span>
      ))}
      {preview.map((a) => <span key={a} className="tab" title={a}><AppTile name={a} /></span>)}
      <button className="tab" aria-label="Add application" title="Add application" aria-current={adding} onClick={onAdd}>{Icons.plus}</button>
      {removing && (
        <dialog ref={dialog} aria-labelledby="remove-title" onClose={() => setRemoving(null)}>
          <h2 id="remove-title">Remove custom settings?</h2>
          <p>This will permanently remove custom settings for the buttons for the app {removing}.</p>
          <button className="primary" onClick={() => { store.removeApp(removing); onSelect(GLOBAL); setRemoving(null); }}>REMOVE</button>{' '}
          <button onClick={() => setRemoving(null)}>CANCEL</button>
        </dialog>
      )}
    </div>
  );
}

export function SelectApplications({ store, ticked, onTick, onConfirm, onDiscard }:
  { store: Assignments; ticked: string[]; onTick(apps: string[]): void; onConfirm(): void; onDiscard(): void }) {
  const apps = store.use((s) => s.apps);
  const [open, setOpen] = useState(true);
  return (
    <>
      <p>Customize the buttons for your favorite applications to be even more efficient.</p>
      <label className="row"><input type="checkbox" checked disabled /> <span>Global settings</span></label>
      <button className="group-header" aria-expanded={open} onClick={() => setOpen(!open)}>ALL APPLICATIONS <span>{open ? '▴' : '▾'}</span></button>
      {open && APPS.filter((a) => !apps.includes(a)).map((a) => (
        <label key={a} className="row">
          <input type="checkbox" checked={ticked.includes(a)}
            onChange={(e) => onTick(e.target.checked ? [...ticked, a] : ticked.filter((t) => t !== a))} />
          <AppTile name={a} /> <span>{a}</span>
        </label>
      ))}
      {ticked.length > 0 && (
        <div className="confirm">
          <button className="primary" onClick={onConfirm}>CONFIRM</button>
          <button onClick={onDiscard}>DISCARD</button>
        </div>
      )}
    </>
  );
}
