import { useState } from 'react';
import { Toggle } from '../../components/controls';
import { Block, Unavailable } from '../../components/settings';
import { LANGUAGES, t } from '../../i18n';
import { useAppSettings } from '../../store/appSettings';
import { useLanguage } from '../../store/language';

const Switch = ({ id, label }: { id: string; label: string }) => {
  const on = useAppSettings((s) => s[id]!);
  return <Toggle label={label} checked={on} onChange={(v) => useAppSettings.setState({ [id]: v })} />;
};

export function AppSettingsScreen({ section }: { section: string }) {
  const [status, setStatus] = useState('');
  const language = useLanguage((s) => s.choice);
  return (
    <div className="device-settings">
      <h2>{t(section)}</h2>
      {section === 'GENERAL' && (
        <>
          <Block title={t('Version {version}', { version: '0.1.0' })}>
            <p role="status">{t(status || 'You have the latest version!')}</p>
            <button className="link" onClick={() => setStatus('No updates: this recreation is updated by rebuilding its package.')}>{t('CHECK FOR UPDATE')}</button>
          </Block>
          <Switch id="autoUpdate" label={t('Automatically install software updates')} />
          <Block title={t('Release notes')} text={t('See what changed in this version.')}>
            <Unavailable>{t('VIEW RELEASE NOTES')}</Unavailable>
          </Block>
          <Block title={t('Language')}>
            <select aria-label={t('Language')} value={language} onChange={(e) => useLanguage.setState({ choice: e.target.value })}>
              <option value="system">{t('Use system language')}</option>
              {LANGUAGES.map(([code, name]) => <option key={code} value={code} lang={code}>{name}</option>)}
            </select>
          </Block>
        </>
      )}
      {section === 'FEEDBACK & SUPPORT' && (
        <>
          <Block title={t('Feedback')} text={t('Tell us what you think of the app.')}>
            <Unavailable>{t('SHARE GENERAL FEEDBACK')}</Unavailable><br />
            <Unavailable>{t('RATE NOW')}</Unavailable><br />
            <Unavailable>{t('SHARE BETA FEEDBACK')}</Unavailable>
          </Block>
          <Block title={t('Support')} text={t('Get help with a problem.')}>
            <Unavailable>{t('REPORT ISSUES / REQUEST SUPPORT')}</Unavailable><br />
            <Unavailable>{t('BLUETOOTH CONNECTIVITY ISSUES REPORT')}</Unavailable>
          </Block>
        </>
      )}
      {section === 'LOGI SERVICES' && (
        <>
          <Switch id="pluginBackground" label={t('Run Logi Plugin Service in the background')} />
          <p>{t('Logi Plugin Service: not included in this recreation')}</p>
          <Unavailable>{t('RESTART LOGI PLUGIN SERVICE')}</Unavailable>
          <Switch id="overlay" label={t('On-Screen Overlay')} />
        </>
      )}
      {section === 'BETA FEATURES' && <Switch id="newActionPicker" label={t('New Action Picker')} />}
      {section === 'NOTIFICATIONS' && (
        <>
          <Switch id="starRatings" label={t('Star ratings')} />
          <Switch id="pluginWarning" label={t('Warn if Logi Plugin Service is needed')} />
          <h2>{t('OVERLAYS')}</h2>
          <Switch id="lowBattery" label={t('Low battery')} />
          <Switch id="lockKeys" label={t('Caps/Num/Scroll/Fn lock')} />
          <Switch id="micMute" label={t('Mic mute/unmute')} />
        </>
      )}
      {section === 'PRIVACY & DATA' && (
        <>
          <Block title={t('Share usage data for')} text={t('Nothing is collected or sent.')} />
          <Switch id="analytics" label={t('Analytics')} />
          <Switch id="recommendations" label={t('Recommendations')} />
          <Block title={t('End User License Agreement')}>
            <Unavailable>{t('READ THE AGREEMENT')}</Unavailable>
          </Block>
        </>
      )}
    </div>
  );
}
