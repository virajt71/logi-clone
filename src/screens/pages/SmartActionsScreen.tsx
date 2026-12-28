import { useState } from 'react';
import { removeSmartAction, saveSmartAction, TEMPLATES, useSmartActions } from '../../store/smartActions';
import { SmartActionEditor, triggerText } from './SmartActionEditor';
import { toast } from '../../components/Toast';
import { ActionIcon } from '../ring/ActionIcon';
import { t } from '../../i18n';

/** An icon per kind of step a template takes. */
const ICON: Record<string, string> = { Application: 'Logi Clone', Keystroke: 'Keyboard shortcut', Text: 'New Note', System: 'Lock Screen', Delay: 'Clock' };

export function SmartActionsScreen() {
  const saved = useSmartActions((s) => s.saved);
  const [creating, setCreating] = useState(false);

  if (creating) return <SmartActionEditor onClose={() => setCreating(false)} />;

  return (
    <div className="smart-list">
      <div className="template-grid">
        {TEMPLATES.map((x) => {
          const added = saved.some((a) => a.name === x.name);
          return (
            <article key={x.name} className="card" title={t(x.text)}>
              <span className="template-icons">{x.steps.map((step, i) => <ActionIcon key={i} name={ICON[step]!} />)}</span>
              <h2>{t(x.name)}</h2>
              <button className={added ? 'pill' : 'primary'} disabled={added}
                onClick={() => saveSmartAction({ name: x.name, trigger: x.trigger, steps: [...x.steps], label: x.category })}>
                {t(added ? 'Added' : 'Add')}
              </button>
            </article>
          );
        })}
      </div>
      <button className="primary new-action" onClick={() => setCreating(true)}>+ {t('New')}</button>
      <ul className="saved">
        {saved.map((a) => (
          <li key={a.id}>
            <span><strong>{t(a.name)}</strong><small>{triggerText(a.trigger)} → {a.steps.map((step) => t(step)).join(', ')}</small></span>
            <button className="icon" aria-label={t('Remove {name}', { name: t(a.name) })} onClick={() => {
              const before = useSmartActions.getState().saved;
              removeSmartAction(a.id);
              toast(t('{name} removed', { name: t(a.name) }), () => useSmartActions.setState({ saved: before }));
            }}>✕</button>
          </li>
        ))}
      </ul>
    </div>
  );
}
