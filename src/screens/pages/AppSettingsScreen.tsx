import { useState } from 'react';
import { Card, Line } from '../../components/Card';
import { Toggle } from '../../components/controls';
import { toast } from '../../components/Toast';
import { LANGUAGES, t } from '../../i18n';
import { useAppSettings } from '../../store/appSettings';
import { useLanguage } from '../../store/language';

const Switch = ({ id, label }: { id: string; label: string }) => {
  const on = useAppSettings((s) => s[id]!);
  return <Toggle label={label} checked={on} onChange={(v) => useAppSettings.setState({ [id]: v })} />;
};

export function AppSettingsScreen() {
  const language = useLanguage((s) => s.choice);
  const [checked, setChecked] = useState(false);
  return (
    <div className="device-stage">
      <div className="cards-column">
        <Card title={t('App')}>
          <Line label={t('Language')}>
            <select aria-label={t('Language')} value={language} onChange={(e) => useLanguage.setState({ choice: e.target.value })}>
              <option value="system">{t('Use system language')}</option>
              {LANGUAGES.map(([code, name]) => <option key={code} value={code} lang={code}>{name}</option>)}
            </select>
          </Line>
          <Line label={t('Version {version}', { version: '0.1.0' })}>
            <button className="pill" onClick={() => { setChecked(true); toast(t('Updated by rebuilding the package')); }}>{t(checked ? 'Up to date' : 'Check')}</button>
          </Line>
        </Card>
        <Card title={t('Notifications')}>
          <Switch id="lowBattery" label={t('Low battery')} />
          <Switch id="lockKeys" label={t('Caps/Num/Scroll/Fn lock')} />
          <Switch id="micMute" label={t('Mic mute/unmute')} />
        </Card>
      </div>
    </div>
  );
}
