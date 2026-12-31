import { useEffect, useState } from 'react';
import { Icons } from '../../components/art';
import { Popover } from '../../components/Popover';
import { toast } from '../../components/Toast';
import { t } from '../../i18n';
import { pickOtherApp, refreshApps, useAppIcon, useAppList } from '../../store/apps';
import { GLOBAL, type AppStore } from '../../store/profiles';

/** The application's own icon, or its initial when none was found. */
export function AppTile({ name }: { name: string }) {
  const icon = useAppIcon(name);
  // Lazy: the list has an icon per installed application, and loading them all holds up opening it.
  return icon
    ? <img className="app-icon" src={icon} alt="" loading="lazy" decoding="async" />
    : <span className="app-tile" aria-hidden="true">{name[0]}</span>;
}

/** Per-application profiles, named in a column down the right side, with the list to add one from. */
export function AppTabs({ store, profile, adding, onSelect, onAdd, onDone }:
  { store: AppStore; profile: string; adding: boolean; onSelect(p: string): void; onAdd(): void; onDone(): void }) {
  const apps = store.useApps();
  return (
    <nav className="profile-tabs" aria-label={t('Profiles')}>
      <button className="profile" aria-label={t('Global settings')} title={t('Global settings')} aria-current={!adding && profile === GLOBAL}
        onClick={() => onSelect(GLOBAL)}>
        <span className="round">{Icons.grid}</span><small>{t('Global')}</small>
      </button>
      {apps.map((a) => (
        <span key={a} className="tab-wrap">
          <button className="profile" aria-label={a} title={a} aria-current={!adding && profile === a} onClick={() => onSelect(a)}>
            <span className="round"><AppTile name={a} /></span><small dir="auto">{a}</small>
          </button>
          <button className="remove" aria-label={t('Remove {name}', { name: a })} onClick={() => {
            const undo = store.removeApp(a);
            onSelect(GLOBAL);
            toast(t('{name} removed', { name: a }), undo);
          }}>×</button>
        </span>
      ))}
      <button className="profile" data-anchor="add-app" aria-label={t('Add application')} title={t('Add application')} aria-expanded={adding} onClick={onAdd}>
        <span className="round add">{Icons.plus}</span><small>{t('Add')}</small>
      </button>
      {adding && <AddApplication store={store} onDone={onDone} />}
    </nav>
  );
}

function AddApplication({ store, onDone }: { store: AppStore; onDone(): void }) {
  const added = store.useApps();
  const all = useAppList();
  const [query, setQuery] = useState('');
  useEffect(refreshApps, []);
  const shown = all.filter((a) => !added.includes(a.name) && a.name.toLowerCase().includes(query.trim().toLowerCase()));
  const add = (name: string) => { store.addApps([name]); onDone(); };

  return (
    <Popover anchor="[data-anchor=add-app]" label={t('Add application')} onClose={onDone}>
      <input className="search" type="search" autoFocus aria-label={t('Search applications')} placeholder={t('Search')} value={query}
        onChange={(e) => setQuery(e.target.value)} />
      <div className="action-list">
        {shown.map(({ name }) => <button key={name} className="action-row" onClick={() => add(name)}><AppTile name={name} /><bdi>{name}</bdi></button>)}
        {!shown.length && <p>{t('No results')}</p>}
      </div>
      <button className="more" onClick={() => void pickOtherApp().then((name) => { if (name && !added.includes(name)) add(name); })}>
        {t('Other…')}
      </button>
    </Popover>
  );
}
