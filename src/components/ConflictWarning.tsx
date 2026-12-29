import { useEffect, useState } from 'react';
import { t } from '../i18n';
import { toast } from './Toast';

const EVERY = 10_000;

/** Shown while Logi Options+ runs, as it takes buttons back from what is set here. */
export function ConflictWarning() {
  const [running, setRunning] = useState(false);
  const [quitting, setQuitting] = useState(false);
  useEffect(() => {
    const ask = () => void window.windowBridge?.conflict().then(setRunning).catch(() => {});
    ask();
    const timer = setInterval(ask, EVERY);
    return () => clearInterval(timer);
  }, []);
  if (!running) return null;
  const quit = async () => {
    setQuitting(true);
    const gone = await window.windowBridge?.quitConflict().catch(() => false);
    setQuitting(false);
    if (gone) setRunning(false);
    else toast(t('Could not quit Logi Options+.'));
  };
  return (
    <div className="chip-warning conflict" role="status">
      <span>{t('Logi Options+ is overriding your buttons.')}</span>
      <button disabled={quitting} onClick={() => void quit()}>{t('Quit Logi Options+')}</button>
    </div>
  );
}
