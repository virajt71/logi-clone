import type { ReactNode } from 'react';
import { t } from '../i18n';
import { Icons } from './art';

export function TopBar({ title, large = false, onBack, children }:
  { title: string; large?: boolean; onBack(): void; children?: ReactNode }) {
  return (
    <header className="topbar">
      <button className="round" aria-label={t('Back to Home')} onClick={onBack}>{Icons.back}</button>
      <h1 className={large ? 'large' : undefined}>{title}</h1>
      {children}
    </header>
  );
}
