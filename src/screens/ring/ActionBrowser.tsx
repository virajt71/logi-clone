import { useRef, useState } from 'react';
import { PLUGINS, type Plugin } from '../../../shared/catalog/ring';
import { ActionIcon } from './ActionIcon';
import { startDrag } from './drag';
import { t } from '../../i18n';

function Rows({ actions, onPick }: { actions: readonly string[]; onPick(a: string): void }) {
  return (
    <ul className="ring-actions">
      {actions.map((a) => (
        <li key={a}>
          <button draggable onDragStart={(e) => startDrag(e, { action: a })} onClick={() => onPick(a)}>
            <ActionIcon name={a} /> {t(a)}
          </button>
        </li>
      ))}
    </ul>
  );
}

/** Right panel: installed plugins, one plugin's categories, or search (spec 3.8). */
export function ActionBrowser({ onPick, hint }: { onPick(a: string): void; hint: string }) {
  const [plugin, setPlugin] = useState<Plugin | null>(PLUGINS[0]!);
  const [query, setQuery] = useState<string | null>(null);
  const [open, setOpen] = useState<string[]>([]);
  const settings = useRef<HTMLDialogElement>(null);
  const [more, setMore] = useState(false);
  const q = query?.trim().toLowerCase() ?? '';

  return (
    <section className="panel" aria-label={t('Actions')}>
      <header className="browser-header">
        <button onClick={() => { setQuery(null); setPlugin(plugin ? null : PLUGINS[0]!); }}>{plugin ? `▦ ${t('ALL ACTIONS')}` : `✕ ${t('CLOSE')}`}</button>
        <span>
          <button disabled aria-label={t('Marketplace')} title={t('The marketplace is not part of this recreation')}>▣</button>{' '}
          <button aria-label={t('Search actions')} aria-pressed={query !== null} onClick={() => setQuery(query === null ? '' : null)}>⌕</button>
        </span>
      </header>
      <div className="panel-body">
        <p className="hint">{hint}</p>
        {query !== null ? (
          <>
            <input className="search" type="search" autoFocus aria-label={t('Search actions')} placeholder={t('Search actions')} value={query}
              onChange={(e) => setQuery(e.target.value)} />
            {!q ? <p>{t('search any action…')}</p> : (() => {
              const found = PLUGINS.flatMap((p) => p.categories.map((c) => ({ p, c, actions: c.actions.filter((a) => t(a).toLowerCase().includes(q)) })))
                .filter((r) => r.actions.length);
              return found.length ? found.map((r) => (
                <div key={r.p.id + r.c.name}>
                  <h3>{t(r.p.name)} · {t(r.c.name)}</h3>
                  <Rows actions={r.actions} onPick={onPick} />
                </div>
              )) : <p>{t('No results')}</p>;
            })()}
          </>
        ) : plugin ? (
          <>
            <div className="plugin-title">
              <h3><span className="badge-os">{plugin.badge}</span> {t(plugin.title)}</h3>
              {plugin.id === 'system' && <button className="bare" aria-label={t('Plugin settings')} title={t('Plugin settings')} onClick={() => settings.current?.showModal()}>⋮</button>}
            </div>
            {plugin.categories.map((c) => {
              const shown = open.includes(c.name);
              return (
                <div key={c.name}>
                  <button className="category" aria-expanded={shown} onClick={() => setOpen(shown ? open.filter((o) => o !== c.name) : [...open, c.name])}>
                    {shown ? '▴' : '▾'} {t(c.name)}
                  </button>
                  {shown && <Rows actions={c.actions} onPick={onPick} />}
                </div>
              );
            })}
          </>
        ) : (
          <>
            <h3>{t('INSTALLED PLUGINS')}</h3>
            <div className="plugins">
              {PLUGINS.map((p) => (
                <button key={p.id} onClick={() => setPlugin(p)}><span className="badge-os">{p.badge}</span> {t(p.name)}</button>
              ))}
            </div>
            <button disabled className="primary" title={t('The marketplace is not part of this recreation')}>{t('FIND MORE FROM MARKETPLACE')}</button>
          </>
        )}
      </div>
      <dialog ref={settings} aria-labelledby="plugin-title" onClose={() => setMore(false)}>
        <h2 id="plugin-title">{t('Plugin Settings')}</h2>
        <p><span className="badge-os">OS</span> <strong>{t('System')}</strong><br />{t('Version {version}', { version: '6.0' })}<br />Logitech Europe SA</p>
        <button className="link" onClick={() => setMore(!more)}>{more ? `${t('Show less')} ▴` : `${t('Show more')} ▾`}</button>
        {more && <p><button disabled>{t('HOMEPAGE')}</button></p>}
        <form method="dialog"><button className="primary">{t('CLOSE')}</button></form>
      </dialog>
    </section>
  );
}
