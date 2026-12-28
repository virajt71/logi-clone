import { useState } from 'react';
import { Block } from '../../components/settings';
import { shortcutFrom } from '../../store/buttons';
import { profileOf, useRing, useRingView } from '../../store/ring';
import { STATUS_TEXT, useShortcutStatus } from '../../store/ringShortcut';
import { ActionIcon } from './ActionIcon';
import { RingEditor } from './RingEditor';
import { t } from '../../i18n';

function Layout() {
  const editing = useRingView((v) => v.editing);
  const setEditing = (on: boolean) => useRingView.setState({ editing: on });
  const slots = useRing((s) => profileOf(s, '')!.slots);
  if (editing) return <RingEditor onClose={() => setEditing(false)} />;
  return (
    <div className="ring-landing">
      <div className="ring-preview" aria-hidden="true">
        <span className="hub" />
        {slots.map((a, i) => (
          <span key={i} className={a ? undefined : 'empty'}
            style={{ left: Math.sin((i * Math.PI) / 4) * 120, top: -Math.cos((i * Math.PI) / 4) * 120 }}>{a && <ActionIcon name={a} />}</span>
        ))}
      </div>
      <button className="primary pill" onClick={() => { useRingView.setState({ from: null }); setEditing(true); }}>{t('CUSTOMIZE RING')} →</button>
    </div>
  );
}

function Settings() {
  const { size, shortcut } = useRing();
  const [problem, setProblem] = useState(false);
  const status = useShortcutStatus((s) => s.status);
  return (
    <div className="device-settings">
      <h2>{t('APPEARANCE')}</h2>
      <Block title={t('Size')} text={t('How large the ring opens.')}>
        {(['Small', 'Medium (Default)', 'Large'] as const).map((o) => (
          <label key={o} className="check">
            <input type="radio" name="ring-size" checked={size === o} onChange={() => useRing.setState({ size: o })} />
            {t(o)}
          </label>
        ))}
      </Block>

      <h2>{t('SHORTCUT')}</h2>
      <Block title={t('Keyboard shortcut')} text={t('Open Actions Ring at your cursor with a keyboard shortcut. Shortcuts should consist of at least 1 modifier key and 1 other key. For example: Ctrl+T, Ctrl+Alt+A')}>
        <div className="field">
          <input aria-label={t('Ring keyboard shortcut')} readOnly placeholder={t('Press key combination')} value={shortcut}
            onKeyDown={(e) => {
              if (e.key === 'Tab' || e.key === 'Escape') return;
              e.preventDefault();
              const next = shortcutFrom(e);
              if (!next) return;
              // Shift alone only changes the character typed, so it does not count as a modifier.
              const ok = e.ctrlKey || e.altKey || e.metaKey;
              setProblem(!ok);
              if (ok) useRing.setState({ shortcut: next });
            }} />
          {shortcut && <button aria-label={t('Clear shortcut')} onClick={() => useRing.setState({ shortcut: '' })}>✕</button>}
        </div>
        {problem && <p role="alert" className="warning">{t('Add Ctrl, Alt or Super to the key.')}</p>}
        <p role="status">{t(STATUS_TEXT[status])}</p>
        <button className="link" onClick={() => void window.ringBridge?.open()}>{t('TRY THE RING')}</button>
      </Block>
    </div>
  );
}

export const RingPage = ({ section }: { section: string }) => (section === 'SETTINGS' ? <Settings /> : <Layout />);
