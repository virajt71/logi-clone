import { useEffect, useState } from 'react';
import { t } from '../../i18n';
import { refreshApps, useAppList } from '../../store/apps';
import { AppTile } from './AppProfiles';

/** An address as typed, with the scheme people leave out; only web and mail addresses are opened. */
export function webAddress(typed: string): string | undefined {
  const text = typed.trim();
  if (!text || /\s/.test(text)) return undefined;
  if (/^(https?:\/\/|mailto:)/i.test(text)) return text;
  return /^[a-z][a-z0-9+.-]*:/i.test(text) ? undefined : `https://${text}`;
}

function Applications({ value, onChange }: { value: string | undefined; onChange(id: string): void }) {
  // Only those with a bundle id, which is what is opened by.
  const apps = useAppList().filter((a) => a.id);
  const [query, setQuery] = useState('');
  useEffect(refreshApps, []);
  const q = query.trim().toLowerCase();
  return (
    <>
      <input className="search" type="search" aria-label={t('Search applications')} placeholder={t('Search')} value={query} onChange={(e) => setQuery(e.target.value)} />
      <div className="action-list">
        {apps.filter((a) => a.name.toLowerCase().includes(q)).map((a) => (
          <button key={a.id} className="action-row" aria-pressed={a.id === value} onClick={() => onChange(a.id!)}><AppTile name={a.name} /><bdi>{a.name}</bdi></button>
        ))}
      </div>
    </>
  );
}

/** Chooses what an Open action opens (macOS). */
export function OpenTarget({ kind, value, onChange }:
  { kind: 'app' | 'file' | 'folder' | 'url'; value: string | undefined; onChange(target: string | undefined): void }) {
  const [typed, setTyped] = useState(value ?? '');
  if (kind === 'app') return <Applications value={value} onChange={onChange} />;
  if (kind === 'url') {
    return (
      <input className="recorder" type="url" dir="ltr" autoFocus aria-label={t('Open web page')} placeholder="https://" value={typed}
        onChange={(e) => { setTyped(e.target.value); onChange(webAddress(e.target.value)); }} />
    );
  }
  return (
    <>
      {value && <p dir="ltr"><bdi>{value}</bdi></p>}
      <button className="primary" onClick={() => void window.appsBridge?.pickPath(kind).then((path) => path && onChange(path))}>{t('Choose…')}</button>
    </>
  );
}
