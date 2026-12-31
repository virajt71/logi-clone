import { useRef, useState, type KeyboardEvent } from 'react';
import { t } from '../i18n';

/** A choice of one, shown as its name with an arrow beside it, opening a rounded list over what is below. */
export function Menu({ label, options, value, onPick, name = t }:
  { label: string; options: string[]; value: string; onPick(v: string): void; name?(v: string): string }) {
  const [open, setOpen] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const close = () => { setOpen(false); button.current?.focus(); };
  const keys = (e: KeyboardEvent<HTMLDivElement>) => {
    if (!open) return;
    if (e.key === 'Escape') {
      // Only the list closes: the pop-up around it stays.
      e.stopPropagation();
      close();
    } else if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
      e.preventDefault();
      const items = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('[role=menuitemradio]')];
      const at = items.indexOf(document.activeElement as HTMLButtonElement);
      items[(at + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length]?.focus();
    }
  };

  return (
    <div className="menu" onKeyDown={keys} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false); }}>
      <button ref={button} className="menu-button" aria-label={label} aria-haspopup="menu" aria-expanded={open} onClick={() => setOpen(!open)}>
        <bdi>{name(value)}</bdi>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {open && (
        <div className="menu-list" role="menu" aria-label={label}>
          {options.map((o) => (
            <button key={o} role="menuitemradio" aria-checked={o === value} autoFocus={o === value}
              onClick={() => { close(); if (o !== value) onPick(o); }}>
              <bdi>{name(o)}</bdi>{o === value && <span aria-hidden="true">✓</span>}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
