import { useEffect, useState } from 'react';
import type { Problem } from '../../shared/health';
import { t } from '../i18n';

/** One short line for each thing that has failed, until it is put right. */
export function Problems() {
  const [problems, setProblems] = useState<Problem[]>([]);
  useEffect(() => {
    void window.healthBridge?.list().then(setProblems).catch(() => {});
    return window.healthBridge?.onChange(setProblems);
  }, []);
  if (!problems.length) return null;
  return (
    <ul className="problems" role="status">
      {problems.map((p) => <li key={p.id}>{t(p.message)}</li>)}
    </ul>
  );
}
