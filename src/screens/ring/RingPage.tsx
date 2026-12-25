import { useState } from 'react';
import { Radios } from '../../components/controls';
import { shortcutFrom } from '../../store/buttons';
import { profileOf, useRing } from '../../store/ring';
import { ActionIcon } from './ActionIcon';
import { RingEditor } from './RingEditor';

function Layout() {
  const [editing, setEditing] = useState(false);
  const slots = useRing((s) => profileOf(s, '')!.slots);
  if (editing) return <RingEditor onClose={() => setEditing(false)} />;
  return (
    <div className="ring-landing">
      <div className="ring-preview" aria-hidden="true">
        {slots.map((a, i) => a && (
          <span key={i} style={{ left: Math.sin((i * Math.PI) / 4) * 90, top: -Math.cos((i * Math.PI) / 4) * 90 }}><ActionIcon name={a} /></span>
        ))}
      </div>
      <button className="primary pill" onClick={() => setEditing(true)}>CUSTOMIZE RING →</button>
    </div>
  );
}

function Settings() {
  const { size, shortcut } = useRing();
  const [problem, setProblem] = useState(false);
  return (
    <div className="device-settings panel-body ring-settings">
      <h2>GENERAL</h2>
      <p>Support</p>
      <p>Feature tour</p>
      <h2>APPEARANCE</h2>
      <Radios name="ring-size" legend="Size" options={['Small', 'Medium (Default)', 'Large'] as const} value={size} onChange={(v) => useRing.setState({ size: v })} />
      <h2>SHORTCUT</h2>
      <h3>Keyboard shortcut</h3>
      <p>Open Actions Ring at your cursor with a keyboard shortcut. Shortcuts should consist of at least 1 modifier key and 1 other key. For example: Ctrl+T, Ctrl+Alt+A</p>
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
      <p>The shortcut is saved, but the pop-up ring it would open is not built yet.</p>
    </div>
  );
}

export const RingPage = ({ section }: { section: string }) => (section === 'SETTINGS' ? <Settings /> : <Layout />);
