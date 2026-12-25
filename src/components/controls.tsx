import type { CSSProperties } from 'react';

export function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange(v: boolean): void }) {
  return (
    <div className="toggle-row">
      <h3>{label}</h3>
      <button role="switch" aria-checked={checked} aria-label={label} className="toggle" onClick={() => onChange(!checked)} />
    </div>
  );
}

export function Radios<T extends string>({ name, legend, options, value, onChange }:
  { name: string; legend: string; options: readonly T[]; value: T; onChange(v: T): void }) {
  return (
    <fieldset>
      <legend>{legend}</legend>
      {options.map((o) => (
        <label key={o}>
          <input type="radio" name={name} checked={value === o} onChange={() => onChange(o)} /> {o}
        </label>
      ))}
    </fieldset>
  );
}

/** Native range input: arrow keys, Home and End work (spec 7.2 row 3). */
export function Slider({ label, value, onChange }: { label: string; value: number; onChange(v: number): void }) {
  return (
    <label className="slider">
      <span><span>{label}</span><output>{value}%</output></span>
      <input type="range" min={0} max={100} step={1} value={value} aria-label={label}
        style={{ '--fill': `${value}%` } as CSSProperties} onChange={(e) => onChange(Number(e.target.value))} />
    </label>
  );
}
