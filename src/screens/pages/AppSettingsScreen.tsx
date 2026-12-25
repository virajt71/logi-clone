import { useState } from 'react';
import { Toggle } from '../../components/controls';
import { SettingsGroup, Unavailable } from '../../components/settings';
import { useAppSettings } from '../../store/appSettings';

const Switch = ({ id, label }: { id: string; label: string }) => {
  const on = useAppSettings((s) => s[id]!);
  return <Toggle label={label} checked={on} onChange={(v) => useAppSettings.setState({ [id]: v })} />;
};

export function AppSettingsScreen({ section }: { section: string }) {
  const [status, setStatus] = useState('');
  return (
    <div className="page-settings">
      <h2>{section}</h2>
      {section === 'GENERAL' && (
        <>
          <SettingsGroup title="Software">
            <div className="card-row">
              <div>
                <p>Version 0.1.0</p>
                <p className="hint" role="status">{status || 'You have the latest version!'}</p>
              </div>
              <button className="link" onClick={() => setStatus('No updates: this recreation is updated by rebuilding its package.')}>CHECK FOR UPDATE</button>
            </div>
            <Switch id="autoUpdate" label="Automatically install software updates" />
            <Unavailable>Release notes</Unavailable>
          </SettingsGroup>
          <SettingsGroup title="Language">
            <div><select aria-label="Language"><option>Use system language</option></select></div>
          </SettingsGroup>
        </>
      )}
      {section === 'FEEDBACK & SUPPORT' && (
        <SettingsGroup>
          {['Share general feedback', 'Rate now', 'Share beta feedback', 'Report issues / request support', 'Bluetooth connectivity issues report']
            .map((t) => <Unavailable key={t}>{t}</Unavailable>)}
        </SettingsGroup>
      )}
      {section === 'LOGI SERVICES' && (
        <>
          <SettingsGroup title="Logi Plugin Service">
            <p className="hint">Logi Plugin Service: not included in this recreation</p>
            <Switch id="pluginBackground" label="Run Logi Plugin Service in the background" />
            <Unavailable>RESTART LOGI PLUGIN SERVICE</Unavailable>
          </SettingsGroup>
          <SettingsGroup title="Overlay">
            <Switch id="overlay" label="On-Screen Overlay" />
          </SettingsGroup>
        </>
      )}
      {section === 'BETA FEATURES' && (
        <SettingsGroup>
          <Switch id="newActionPicker" label="New Action Picker" />
        </SettingsGroup>
      )}
      {section === 'NOTIFICATIONS' && (
        <>
          <SettingsGroup title="General">
            <Switch id="starRatings" label="Star ratings" />
            <Switch id="pluginWarning" label="Warn if Logi Plugin Service is needed" />
          </SettingsGroup>
          <SettingsGroup title="Overlays">
            <Switch id="lowBattery" label="Low battery" />
            <Switch id="lockKeys" label="Caps/Num/Scroll/Fn lock" />
            <Switch id="micMute" label="Mic mute/unmute" />
          </SettingsGroup>
        </>
      )}
      {section === 'PRIVACY & DATA' && (
        <>
          <SettingsGroup title="Share usage data for">
            <Switch id="analytics" label="Analytics" />
            <Switch id="recommendations" label="Recommendations" />
            <p className="hint">Nothing is collected or sent.</p>
          </SettingsGroup>
          <SettingsGroup title="Legal">
            <Unavailable>End User License Agreement</Unavailable>
          </SettingsGroup>
        </>
      )}
    </div>
  );
}
