import type { CSSProperties } from 'react';
import { t } from '../i18n';

export function Toggle({ label, hint, checked, disabled, onChange }: { label: string; hint?: string; checked: boolean; disabled?: boolean; onChange(v: boolean): void }) {
  return (
    <div className="toggle-row">
      <div><h3>{label}</h3>{hint && <small>{hint}</small>}</div>
      <button role="switch" aria-checked={checked} aria-label={label} className="toggle" disabled={disabled} onClick={() => onChange(!checked)} />
    </div>
  );
}

export function Radios<T extends string>({ name, legend, options, value, onChange }:
  { name: string; legend: string; options: readonly T[]; value: T; onChange(v: T): void }) {
  return (
    <fieldset>
      {legend && <legend>{legend}</legend>}
      {options.map((o) => (
        <label key={o}>
          <input type="radio" name={name} checked={value === o} onChange={() => onChange(o)}
            // The device may be doing something else than what is marked, so choosing it again sends it again.
            onClick={() => { if (value === o) onChange(o); }} /> {t(o)}
        </label>
      ))}
    </fieldset>
  );
}

/** Native range input: arrow keys, Home and End work (spec 7.2 row 3). */
export function Slider({ label, value, onChange, min = 0, max = 100, format = (v: number) => `${v}%`, disabled = false }:
  { label: string; value: number; onChange(v: number): void; min?: number; max?: number; format?(v: number): string; disabled?: boolean }) {
  return (
    <label className={disabled ? 'slider disabled' : 'slider'}>
      <span><span>{label}</span><output dir="auto">{format(value)}</output></span>
      <input type="range" min={min} max={max} step={1} value={value} disabled={disabled} aria-label={label} aria-valuetext={format(value)}
        style={{ '--fill': `${((value - min) / (max - min)) * 100}%` } as CSSProperties} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}
