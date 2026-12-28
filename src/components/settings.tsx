import type { ReactNode } from 'react';
import { t } from '../i18n';

/** One setting on a Settings page: a bold title, its explanation and its controls. */
export function Block({ title, text, children }: { title: string; text?: string; children?: ReactNode }) {
  return (
    <div className="block">
      <h3>{title}</h3>
      {text && <p>{text}</p>}
      {children}
    </div>
  );
}

/** A link to a website or service this recreation does not have. */
export const Unavailable = ({ children }: { children: string }) => (
  <button className="link" disabled title={t('Not part of this recreation')}>{children}</button>
);
