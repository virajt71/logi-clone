import { useEffect, useRef, useState } from 'react';
import { Icons } from '../../components/art';
import { pickOtherApp, refreshApps, useAppIcon, useAppList } from '../../store/apps';
import { GLOBAL, type AppStore } from '../../store/profiles';
import { t } from '../../i18n';

/** The application's own icon, or its initial when none was found. */
export function AppTile({ name }: { name: string }) {
  const icon = useAppIcon(name);
  return icon
    ? <img className="app-icon" src={icon} alt="" />
    : <span className="app-tile" aria-hidden="true">{name[0]}</span>;
}

/** Per-application tabs at the top of the screen (spec 3.5). `preview` holds apps ticked but not yet confirmed. */
export function AppTabs({ store, profile, preview, adding, onSelect, onAdd }:
  { store: AppStore; profile: string; preview: string[]; adding: boolean; onSelect(p: string): void; onAdd(): void }) {
  const apps = store.useApps();
  const [removing, setRemoving] = useState<string | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (removing) dialog.current?.showModal(); }, [removing]);
  const empty = !apps.length && !preview.length;

  return (
    <div className="app-tabs profile-tabs" aria-label={t('Profiles')}>
      <button className="tab" aria-label={t('Global settings')} title={t('Global settings')} aria-current={!adding && profile === GLOBAL}
        onClick={() => onSelect(GLOBAL)}>{Icons.grid}</button>
      {empty && <span className="divider" />}
      {apps.map((a) => (
        <span key={a} className="tab-wrap">
          <button className="tab" aria-label={a} title={a} aria-current={!adding && profile === a} onClick={() => onSelect(a)}>
            <AppTile name={a} />
          </button>
          <button className="remove" aria-label={t('Remove {name}', { name: a })} onClick={() => setRemoving(a)}>×</button>
        </span>
      ))}
      {preview.map((a) => <span key={a} className="tab" title={a}><AppTile name={a} /></span>)}
      <button className={empty ? 'tab labelled' : 'tab'} aria-label={t('Add application')} title={t('Add application')} aria-current={adding} onClick={onAdd}>
        {Icons.plus}{empty && ` ${t('ADD APPLICATION')}`}
      </button>
      {removing && (
        <dialog ref={dialog} aria-labelledby="remove-title" onClose={() => setRemoving(null)}>
          <h2 id="remove-title">{t('Remove custom settings?')}</h2>
          <p>{t('This will permanently remove custom settings for the app {name}.', { name: removing })}</p>
          <button className="primary" onClick={() => { store.removeApp(removing); onSelect(GLOBAL); setRemoving(null); }}>{t('REMOVE')}</button>{' '}
          <button onClick={() => setRemoving(null)}>{t('CANCEL')}</button>
        </dialog>
      )}
    </div>
  );
}

export function SelectApplications({ store, ticked, onTick, onConfirm, onDiscard }:
  { store: AppStore; ticked: string[]; onTick(apps: string[]): void; onConfirm(): void; onDiscard(): void }) {
  const added = store.useApps();
  const all = useAppList();
  const [open, setOpen] = useState(true);
  const [query, setQuery] = useState('');
  useEffect(refreshApps, []);
  const shown = all.filter((a) => !added.includes(a.name) && a.name.toLowerCase().includes(query.trim().toLowerCase()));

  return (
    <>
      <p>{t('Customize the buttons for your favorite applications to be even more efficient.')}</p>
      <label className="row"><input type="checkbox" checked disabled /> <span>{t('Global settings')}</span></label>
      <input className="search" type="search" aria-label={t('Search applications')} placeholder={t('Search')} value={query}
        onChange={(e) => setQuery(e.target.value)} />
      <button className="group-header" aria-expanded={open} onClick={() => setOpen(!open)}>{t('ALL APPLICATIONS')} <span>{open ? '▴' : '▾'}</span></button>
      {open && shown.map(({ name }) => (
        <label key={name} className="row">
          <input type="checkbox" checked={ticked.includes(name)}
            onChange={(e) => onTick(e.target.checked ? [...ticked, name] : ticked.filter((x) => x !== name))} />
          <AppTile name={name} /> <span>{name}</span>
        </label>
      ))}
      {open && !shown.length && <p>{t('No results')}</p>}
      <button onClick={() => void pickOtherApp().then((name) => { if (name && !added.includes(name) && !ticked.includes(name)) onTick([...ticked, name]); })}>
        {t('ADD OTHER APPLICATION')}
      </button>
      {ticked.length > 0 && (
        <div className="confirm">
          <button className="primary" onClick={onConfirm}>{t('CONFIRM')}</button>
          <button onClick={onDiscard}>{t('DISCARD')}</button>
        </div>
      )}
    </>
  );
}
