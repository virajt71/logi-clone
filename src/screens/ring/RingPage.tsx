import { useState } from 'react';
import { Radios } from '../../components/controls';
import { SettingsGroup, Unavailable } from '../../components/settings';
import { shortcutFrom } from '../../store/buttons';
import { profileOf, useRing } from '../../store/ring';
import { STATUS_TEXT, useShortcutStatus } from '../../store/ringShortcut';
import { ActionIcon } from './ActionIcon';
import { RingEditor } from './RingEditor';

function Layout() {
  const [editing, setEditing] = useState(false);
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
      <button className="primary pill" onClick={() => setEditing(true)}>CUSTOMIZE RING →</button>
    </div>
  );
}

function Settings() {
  const { size, shortcut } = useRing();
  const [problem, setProblem] = useState(false);
  const status = useShortcutStatus((s) => s.status);
  return (
    <div className="page-settings">
      <h2>SETTINGS</h2>
      <SettingsGroup title="General">
        <Unavailable>Support</Unavailable>
        <Unavailable>Feature tour</Unavailable>
      </SettingsGroup>
      <SettingsGroup title="Appearance">
        <div className="segmented">
          <Radios name="ring-size" legend="Size" options={['Small', 'Medium (Default)', 'Large'] as const} value={size} onChange={(v) => useRing.setState({ size: v })} />
        </div>
      </SettingsGroup>
      <SettingsGroup title="Shortcut">
        <div>
          <p>Keyboard shortcut</p>
          <p className="hint">Open Actions Ring at your cursor with a keyboard shortcut. Shortcuts should consist of at least 1 modifier key and 1 other key. For example: Ctrl+T, Ctrl+Alt+A</p>
          <div className="field">
            <input aria-label="Ring keyboard shortcut" readOnly placeholder="Press key combination" value={shortcut}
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
            {shortcut && <button aria-label="Clear shortcut" onClick={() => useRing.setState({ shortcut: '' })}>✕</button>}
          </div>
          {problem && <p role="alert" className="warning">Add Ctrl, Alt or Super to the key.</p>}
        </div>
        <div className="card-row">
          <p className="hint" role="status">{STATUS_TEXT[status]}</p>
          <button className="link" onClick={() => void window.ringBridge?.open()}>TRY THE RING</button>
        </div>
      </SettingsGroup>
    </div>
  );
}

export const RingPage = ({ section }: { section: string }) => (section === 'SETTINGS' ? <Settings /> : <Layout />);
