import { useEffect, useRef, useState } from 'react';
import { Icons } from '../../components/art';
import { shortcutFrom } from '../../store/buttons';
import { saveSmartAction, STEPS, TRIGGERS } from '../../store/smartActions';
import { t } from '../../i18n';

/** "If… / Then…" editor shell (spec 3.10). Nothing runs. */
/** "Shortcut: Ctrl + T" is saved in English; only the word is translated. */
export const triggerText = (v: string) => v.startsWith('Shortcut: ') ? `${t('Shortcut')}: ${v.slice(10)}` : t(v);

export function SmartActionEditor({ onClose }: { onClose(saved: boolean): void }) {
  const [trigger, setTrigger] = useState('');
  const [steps, setSteps] = useState<string[]>([]);
  const [label, setLabel] = useState<string | null>(null);
  const [problem, setProblem] = useState(false);
  const [capture, setCapture] = useState('');
  const dialog = useRef<HTMLDialogElement>(null);
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => root.current?.focus(), []);

  return (
    <div className="smart-editor" ref={root} tabIndex={-1}>
      <button className="bare" aria-label={t('Back to Smart Actions')} onClick={() => onClose(false)}>{Icons.back}</button>
      <section aria-labelledby="if">
        <h2 id="if">{t('If…')}</h2>
        <p>{t('Trigger')}</p>
        <div className="choices">
          {TRIGGERS.map((k) => (
            <button key={k} aria-pressed={trigger === k || (k === 'Shortcut' && trigger.startsWith('Shortcut'))}
              onClick={() => { if (k === 'Shortcut') { setCapture(''); dialog.current?.showModal(); } else setTrigger(k); }}>{t(k)}</button>
          ))}
        </div>
      </section>
      <section aria-labelledby="then">
        <h2 id="then">{t('Then…')}</h2>
        <p>{t('Actions')}</p>
        <div className="choices">{STEPS.map((s) => <button key={s} onClick={() => setSteps([...steps, s])}>{t(s)}</button>)}</div>
        <ol>
          {steps.map((s, i) => (
            <li key={`${s}-${i}`}>{t(s)} <button className="bare" aria-label={t('Remove step {n}', { n: i + 1 })} onClick={() => setSteps(steps.filter((_, j) => j !== i))}>✕</button></li>
          ))}
        </ol>
      </section>
      {label === null
        ? <button onClick={() => setLabel('')}>+ {t('Add label')}</button>
        : <div className="field"><input aria-label={t('Label')} autoFocus value={label} onChange={(e) => setLabel(e.target.value)} /></div>}
      {problem && (!trigger || !steps.length) && <p role="alert" className="warning">{t('Pick a trigger and an action')}</p>}
      <p>
        <button className="primary" onClick={() => { if (saveSmartAction({ trigger, steps, label: label?.trim() ?? '' })) onClose(true); else setProblem(true); }}>{t('Save')}</button>
      </p>
      <dialog ref={dialog} aria-labelledby="shortcut-title">
        <h2 id="shortcut-title">{t('Shortcut')}</h2>
        <div className="field">
          <input aria-label={t('Trigger shortcut')} readOnly autoFocus placeholder={t('Press keys')} value={capture}
            onKeyDown={(e) => {
              if (e.key === 'Tab' || e.key === 'Escape') return;
              e.preventDefault();
              const next = shortcutFrom(e);
              if (next) setCapture(next);
            }} />
        </div>
        <form method="dialog">
          <p>
            <button className="primary" disabled={!capture} onClick={() => setTrigger(`Shortcut: ${capture}`)}>{t('Save')}</button>{' '}
            <button>{t('Cancel')}</button>
          </p>
        </form>
      </dialog>
    </div>
  );
}
