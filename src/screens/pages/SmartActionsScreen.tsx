import { useState } from 'react';
import { useNav } from '../../store/nav';
import { removeSmartAction, saveSmartAction, TEMPLATES, useSmartActions } from '../../store/smartActions';
import { SmartActionEditor } from './SmartActionEditor';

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
  const templates = TEMPLATES.filter((t) => (category === 'All' || t.category === category) && t.name.toLowerCase().includes(q));
  const mine = saved.filter((a) => `${a.name} ${a.label}`.toLowerCase().includes(q));
  if (sort === 'Name') mine.sort((a, b) => a.name.localeCompare(b.name));
  else mine.reverse();

  return (
    <div className="smart-list">
      <div className="smart-bar">
        <input className="search" type="search" aria-label="Search Smart Actions" placeholder="Search" value={query} onChange={(e) => setQuery(e.target.value)} />
        <button disabled title="Import is not built yet">IMPORT</button>
        <button className="primary" onClick={() => setCreating(true)}>CREATE</button>
      </div>
      {!dismissed.includes(section) && (
        <div className="banner">{BANNERS[section]} <button className="bare" aria-label="Dismiss" onClick={() => setDismissed([...dismissed, section])}>✕</button></div>
      )}
      {section === 'TEMPLATES' ? (
        <>
          <div className="choices">
            {CATEGORIES.map((c) => <button key={c} className="pill-small" aria-pressed={category === c} onClick={() => setCategory(c)}>{c}</button>)}
          </div>
          <div className="template-grid">
            {templates.map((t) => {
              const added = saved.some((a) => a.name === t.name);
              return (
                <article key={t.name}>
                  <h3>{t.name}</h3>
                  <p>{t.text}</p>
                  <small>{t.category}</small>
                  <button className="primary" disabled={added}
                    onClick={() => saveSmartAction({ name: t.name, trigger: t.trigger, steps: [...t.steps], label: t.category })}>
                    {added ? 'ADDED' : 'ADD'}
                  </button>
                </article>
              );
            })}
          </div>
          {!templates.length && <p>No results</p>}
        </>
      ) : (
        <>
          <select aria-label="Sort" value={sort} onChange={(e) => setSort(e.target.value)}><option>Most Recent</option><option>Name</option></select>
          {mine.length ? (
            <ul className="saved">
              {mine.map((a) => (
                <li key={a.id}>
                  <span><strong>{a.name}</strong><small>If {a.trigger} → {a.steps.join(', ')}{a.label && ` · ${a.label}`}</small></span>
                  <button onClick={() => removeSmartAction(a.id)} aria-label={`Remove ${a.name}`}>REMOVE</button>
                </li>
              ))}
            </ul>
          ) : <p className="empty">{saved.length ? 'No results' : 'No Smart Actions yet'}</p>}
        </>
      )}
      <p><button className="link" disabled>FEATURE TOUR</button> <button className="link" disabled>FEEDBACK</button></p>
    </div>
  );
}
