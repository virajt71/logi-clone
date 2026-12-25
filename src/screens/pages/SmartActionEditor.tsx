import { useEffect, useRef, useState } from 'react';
import { Icons } from '../../components/art';
import { shortcutFrom } from '../../store/buttons';
import { saveSmartAction, STEPS, TRIGGERS } from '../../store/smartActions';

/** "If… / Then…" editor shell (spec 3.10). Nothing runs. */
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
      <button className="bare" aria-label="Back to Smart Actions" onClick={() => onClose(false)}>{Icons.back}</button>
      <section aria-labelledby="if">
        <h2 id="if">If…</h2>
        <p>Add trigger</p>
        <div className="choices">
          {TRIGGERS.map((t) => (
            <button key={t} aria-pressed={trigger === t || (t === 'Shortcut' && trigger.startsWith('Shortcut'))}
              onClick={() => { if (t === 'Shortcut') { setCapture(''); dialog.current?.showModal(); } else setTrigger(t); }}>{t}</button>
          ))}
        </div>
        {trigger && <p>Trigger: <strong>{trigger}</strong></p>}
      </section>
      <section aria-labelledby="then">
        <h2 id="then">Then…</h2>
        <p>Add action</p>
        <div className="choices">{STEPS.map((s) => <button key={s} onClick={() => setSteps([...steps, s])}>{s}</button>)}</div>
        <ol>
          {steps.map((s, i) => (
            <li key={`${s}-${i}`}>{s} <button className="bare" aria-label={`Remove step ${i + 1}`} onClick={() => setSteps(steps.filter((_, j) => j !== i))}>✕</button></li>
          ))}
        </ol>
      </section>
      {label === null
        ? <button onClick={() => setLabel('')}>+ Add label</button>
        : <div className="field"><input aria-label="Label" autoFocus value={label} onChange={(e) => setLabel(e.target.value)} /></div>}
      {problem && (!trigger || !steps.length) && <p role="alert" className="warning">Choose a trigger and at least one action before saving.</p>}
      <p>
        <button disabled title="Smart Actions do not run in this recreation">TRY IT</button>{' '}
        <button className="primary" onClick={() => { if (saveSmartAction({ trigger, steps, label: label?.trim() ?? '' })) onClose(true); else setProblem(true); }}>SAVE</button>
      </p>
      <dialog ref={dialog} aria-labelledby="shortcut-title">
        <h2 id="shortcut-title">Shortcut</h2>
        <p>Use up to 3 modifier keys (Ctrl, Alt, Shift) and one other key. This shortcut will override OS shortcut.</p>
        <div className="field">
          <input aria-label="Trigger shortcut" readOnly autoFocus placeholder="Press keys" value={capture}
            onKeyDown={(e) => {
              if (e.key === 'Tab' || e.key === 'Escape') return;
              e.preventDefault();
              const next = shortcutFrom(e);
              if (next) setCapture(next);
            }} />
        </div>
        <form method="dialog">
          <p>
            <button className="primary" disabled={!capture} onClick={() => setTrigger(`Shortcut: ${capture}`)}>CONFIRM</button>{' '}
            <button>CANCEL</button>
          </p>
        </form>
      </dialog>
    </div>
  );
}
