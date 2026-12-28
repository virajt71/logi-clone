import { useState } from 'react';
import { useNav } from '../../store/nav';
import { removeSmartAction, saveSmartAction, TEMPLATES, useSmartActions } from '../../store/smartActions';
import { SmartActionEditor, triggerText } from './SmartActionEditor';
import { t } from '../../i18n';

const CATEGORIES = ['All', ...new Set(TEMPLATES.map((t) => t.category))];
const BANNERS: Record<string, string> = {
  TEMPLATES: 'Start from a template, then make it your own.',
  MANAGE: 'Your saved Smart Actions are listed here.'
};

export function SmartActionsScreen({ section }: { section: string }) {
  const saved = useSmartActions((s) => s.saved);
  const selectSection = useNav((s) => s.selectSection);
  const [creating, setCreating] = useState(false);
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState('All');
  const [sort, setSort] = useState('Most Recent');
  const [dismissed, setDismissed] = useState<string[]>([]);
  const q = query.trim().toLowerCase();

  if (creating) {
    return <SmartActionEditor onClose={(done) => { setCreating(false); if (done) selectSection('smart-actions', 'MANAGE'); }} />;
  }
  const templates = TEMPLATES.filter((x) => (category === 'All' || x.category === category) && t(x.name).toLowerCase().includes(q));
  const mine = saved.filter((a) => `${a.name} ${a.label}`.toLowerCase().includes(q));
  if (sort === 'Name') mine.sort((a, b) => a.name.localeCompare(b.name));
  else mine.reverse();

  return (
    <div className="smart-list">
      <div className="smart-bar">
        <input className="search" type="search" aria-label={t('Search Smart Actions')} placeholder={t('Search')} value={query} onChange={(e) => setQuery(e.target.value)} />
        <button disabled title={t('Import is not built yet')}>{t('IMPORT')}</button>
        <button className="primary" onClick={() => setCreating(true)}>{t('CREATE')}</button>
      </div>
      {!dismissed.includes(section) && (
        <div className="banner">{t(BANNERS[section]!)} <button className="bare" aria-label={t('Dismiss')} onClick={() => setDismissed([...dismissed, section])}>✕</button></div>
      )}
      {section === 'TEMPLATES' ? (
        <>
          <div className="choices">
            {CATEGORIES.map((c) => <button key={c} className="pill-small" aria-pressed={category === c} onClick={() => setCategory(c)}>{t(c)}</button>)}
          </div>
          <div className="template-grid">
            {templates.map((x) => {
              const added = saved.some((a) => a.name === x.name);
              return (
                <article key={x.name}>
                  <h3>{t(x.name)}</h3>
                  <p>{t(x.text)}</p>
                  <small>{t(x.category)}</small>
                  <button className="primary" disabled={added}
                    onClick={() => saveSmartAction({ name: x.name, trigger: x.trigger, steps: [...x.steps], label: x.category })}>
                    {t(added ? 'ADDED' : 'ADD')}
                  </button>
                </article>
              );
            })}
          </div>
          {!templates.length && <p>{t('No results')}</p>}
        </>
      ) : (
        <>
          <select aria-label={t('Sort')} value={sort} onChange={(e) => setSort(e.target.value)}><option value="Most Recent">{t('Most Recent')}</option><option value="Name">{t('Name')}</option></select>
          {mine.length ? (
            <ul className="saved">
              {mine.map((a) => (
                <li key={a.id}>
                  <span><strong>{t(a.name)}</strong><small>{t('If {trigger}', { trigger: triggerText(a.trigger) })} → {a.steps.map((s) => t(s)).join(', ')}{a.label && ` · ${t(a.label)}`}</small></span>
                  <button onClick={() => removeSmartAction(a.id)} aria-label={t('Remove {name}', { name: t(a.name) })}>{t('REMOVE')}</button>
                </li>
              ))}
            </ul>
          ) : <p className="empty">{t(saved.length ? 'No results' : 'No Smart Actions yet')}</p>}
        </>
      )}
      <p><button className="link" disabled>{t('FEATURE TOUR')}</button> <button className="link" disabled>{t('FEEDBACK')}</button></p>
    </div>
  );
}
