import type { ReactNode } from 'react';

/** A titled group of settings. */
export function Card({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="card">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

/** A name with its control at the other end. */
export function Line({ label, children }: { label: ReactNode; children: ReactNode }) {
  return (
    <div className="line">
      <span>{label}</span>
      {children}
    </div>
  );
}
