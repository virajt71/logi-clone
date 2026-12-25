import { useState } from 'react';
import { Toggle } from '../../components/controls';
import { Block, Unavailable } from '../../components/settings';
import { useAppSettings } from '../../store/appSettings';

const Switch = ({ id, label }: { id: string; label: string }) => {
  const on = useAppSettings((s) => s[id]!);
  return <Toggle label={label} checked={on} onChange={(v) => useAppSettings.setState({ [id]: v })} />;
};

export function AppSettingsScreen({ section }: { section: string }) {
  const [status, setStatus] = useState('');
  return (
    <div className="device-settings">
      <h2>{section}</h2>
      {section === 'GENERAL' && (
        <>
          <Block title="Version 0.1.0">
            <p role="status">{status || 'You have the latest version!'}</p>
            <button className="link" onClick={() => setStatus('No updates: this recreation is updated by rebuilding its package.')}>CHECK FOR UPDATE</button>
          </Block>
          <Switch id="autoUpdate" label="Automatically install software updates" />
          <Block title="Release notes" text="See what changed in this version.">
            <Unavailable>VIEW RELEASE NOTES</Unavailable>
          </Block>
          <Block title="Language">
            <select aria-label="Language"><option>Use system language</option></select>
          </Block>
        </>
      )}
      {section === 'FEEDBACK & SUPPORT' && (
        <>
          <Block title="Feedback" text="Tell us what you think of the app.">
            <Unavailable>SHARE GENERAL FEEDBACK</Unavailable><br />
            <Unavailable>RATE NOW</Unavailable><br />
            <Unavailable>SHARE BETA FEEDBACK</Unavailable>
          </Block>
          <Block title="Support" text="Get help with a problem.">
            <Unavailable>REPORT ISSUES / REQUEST SUPPORT</Unavailable><br />
            <Unavailable>BLUETOOTH CONNECTIVITY ISSUES REPORT</Unavailable>
          </Block>
        </>
      )}
      {section === 'LOGI SERVICES' && (
        <>
          <Switch id="pluginBackground" label="Run Logi Plugin Service in the background" />
          <p>Logi Plugin Service: not included in this recreation</p>
          <Unavailable>RESTART LOGI PLUGIN SERVICE</Unavailable>
          <Switch id="overlay" label="On-Screen Overlay" />
        </>
      )}
      {section === 'BETA FEATURES' && <Switch id="newActionPicker" label="New Action Picker" />}
      {section === 'NOTIFICATIONS' && (
        <>
          <Switch id="starRatings" label="Star ratings" />
          <Switch id="pluginWarning" label="Warn if Logi Plugin Service is needed" />
          <h2>OVERLAYS</h2>
          <Switch id="lowBattery" label="Low battery" />
          <Switch id="lockKeys" label="Caps/Num/Scroll/Fn lock" />
          <Switch id="micMute" label="Mic mute/unmute" />
        </>
      )}
      {section === 'PRIVACY & DATA' && (
        <>
          <Block title="Share usage data for" text="Nothing is collected or sent." />
          <Switch id="analytics" label="Analytics" />
          <Switch id="recommendations" label="Recommendations" />
          <Block title="End User License Agreement">
            <Unavailable>READ THE AGREEMENT</Unavailable>
          </Block>
        </>
      )}
    </div>
  );
}
