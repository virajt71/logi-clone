import type { ReactNode } from 'react';

/** A titled card of settings; each child is one row. */
export const SettingsGroup = ({ title, children }: { title?: string; children: ReactNode }) => (
  <section className="group">
    {title && <h3>{title}</h3>}
    <div className="card">{children}</div>
  </section>
);

/** Things that would open a website or a service this recreation does not have. */
export const Unavailable = ({ children }: { children: string }) => (
  <div className="card-row">
    <button className="link" disabled title="Not part of this recreation">{children}</button>
    <small>Not available</small>
  </div>
);
