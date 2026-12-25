import { useState } from 'react';
import { Toggle } from '../../components/controls';
import { useAppSettings } from '../../store/appSettings';

const Switch = ({ id, label }: { id: string; label: string }) => {
  const on = useAppSettings((s) => s[id]!);
  return <Toggle label={label} checked={on} onChange={(v) => useAppSettings.setState({ [id]: v })} />;
};

/** Things that would open a website or a service this recreation does not have. */
const Unavailable = ({ children }: { children: string }) => (
  <p><button className="link" disabled title="Not part of this recreation">{children}</button></p>
);

export function AppSettingsScreen({ section }: { section: string }) {
  const [status, setStatus] = useState('');
  return (
    <div className="device-settings">
      <h2>{section}</h2>
      {section === 'GENERAL' && (
        <>
          <p>Version 0.1.0</p>
          <p role="status">{status || 'You have the latest version!'}</p>
          <button className="link" onClick={() => setStatus('No updates: this recreation is updated by rebuilding its package.')}>CHECK FOR UPDATE</button>
          <Unavailable>Release notes</Unavailable>
          <Switch id="autoUpdate" label="Automatically install software updates" />
          <h3 className="spaced">Language</h3>
          <select aria-label="Language"><option>Use system language</option></select>
        </>
      )}
      {section === 'FEEDBACK & SUPPORT' &&
        ['Share general feedback', 'Rate now', 'Share beta feedback', 'Report issues / request support', 'Bluetooth connectivity issues report']
          .map((t) => <Unavailable key={t}>{t}</Unavailable>)}
      {section === 'LOGI SERVICES' && (
        <>
          <p>Logi Plugin Service: not included in this recreation</p>
          <Switch id="pluginBackground" label="Run Logi Plugin Service in the background" />
          <Unavailable>RESTART LOGI PLUGIN SERVICE</Unavailable>
          <Switch id="overlay" label="On-Screen Overlay" />
        </>
      )}
      {section === 'BETA FEATURES' && <Switch id="newActionPicker" label="New Action Picker" />}
      {section === 'NOTIFICATIONS' && (
        <>
          <h3 className="spaced">General</h3>
          <Switch id="starRatings" label="Star ratings" />
          <Switch id="pluginWarning" label="Warn if Logi Plugin Service is needed" />
          <h3 className="spaced">Overlays</h3>
          <Switch id="lowBattery" label="Low battery" />
          <Switch id="lockKeys" label="Caps/Num/Scroll/Fn lock" />
          <Switch id="micMute" label="Mic mute/unmute" />
        </>
      )}
      {section === 'PRIVACY & DATA' && (
        <>
          <h3 className="spaced">Share usage data for</h3>
          <Switch id="analytics" label="Analytics" />
          <Switch id="recommendations" label="Recommendations" />
          <p>Nothing is collected or sent.</p>
          <Unavailable>End User License Agreement</Unavailable>
        </>
      )}
    </div>
  );
}
