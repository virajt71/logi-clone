/** The Flow tab's Sharing button and what it opens. */
import { useEffect, useState } from 'react';
import { Toggle } from '../../components/controls';
import { Popover } from '../../components/Popover';
import { t } from '../../i18n';
import { useShare, useShareState } from '../../store/share';
import { PickerHeader } from '../device/ActionPicker';

const PAUSE_MS = 10 * 60_000;

export function Sharing() {
  const settings = useShare();
  const problem = useShareState((s) => s.problem);
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const paused = settings.pausedUntil > now;
  // The button and the panel go back to normal by themselves when the pause ends.
  useEffect(() => {
    setNow(Date.now());
    if (settings.pausedUntil <= Date.now()) return;
    const timer = setTimeout(() => setNow(Date.now()), settings.pausedUntil - Date.now() + 100);
    return () => clearTimeout(timer);
  }, [settings.pausedUntil]);
  return (
    <>
      <button className="pill" data-anchor="sharing" aria-expanded={open} onClick={() => setOpen(!open)}>{t('Sharing')}</button>
      {open && (
        <Popover below alone anchor="[data-anchor=sharing]" label={t('Sharing')} onClose={() => setOpen(false)}>
          <PickerHeader title={t('Sharing')} onClose={() => setOpen(false)} />
          {problem && <p className="chip-warning" role="status">{t(problem)}</p>}
          <Toggle label={t('Share what I copy')} checked={settings.on} onChange={(on) => useShare.setState({ on })} />
          <Toggle label={t('Text')} checked={settings.on && settings.text} disabled={!settings.on} onChange={(text) => useShare.setState({ text })} />
          <Toggle label={t('Pictures')} checked={settings.on && settings.images} disabled={!settings.on} onChange={(images) => useShare.setState({ images })} />
          <Toggle label={t('Files')} checked={settings.on && settings.files} disabled={!settings.on} onChange={(files) => useShare.setState({ files })} />
          <p className="share-note">{t('Passwords marked as secret are never sent; others can’t be recognised.')}</p>
          <button className="pill" disabled={!settings.on} onClick={() => useShare.setState({ pausedUntil: paused ? 0 : Date.now() + PAUSE_MS })}>
            {t(paused ? 'Resume' : 'Pause for 10 minutes')}
          </button>
        </Popover>
      )}
    </>
  );
}
