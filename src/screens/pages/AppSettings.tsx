import { Line } from '../../components/Card';
import { Toggle } from '../../components/controls';
import { Menu } from '../../components/Menu';
import { toast } from '../../components/Toast';
import { LANGUAGES, t } from '../../i18n';
import { useAppSettings } from '../../store/appSettings';
import { useLanguage } from '../../store/language';

const Switch = ({ id, label }: { id: string; label: string }) => {
  const on = useAppSettings((s) => s[id]!);
  return <Toggle label={label} checked={on} onChange={(v) => useAppSettings.setState({ [id]: v })} />;
};

/** What the gear on Home opens: language, version and the three notices. */
export function AppSettings() {
  const language = useLanguage((s) => s.choice);
  const name = (code: string) => LANGUAGES.find(([c]) => c === code)?.[1] ?? t('Use system language');
  return (
    <div className="app-settings">
      <Line label={t('Language')}>
        <Menu label={t('Language')} options={['system', ...LANGUAGES.map(([code]) => code)]} value={language} name={name}
          onPick={(choice) => useLanguage.setState({ choice })} />
      </Line>
      <Line label={t('Version {version}', { version: '0.1.0' })}>
        <button className="pill" onClick={() => toast(t('Updated by rebuilding the package'))}>{t('Check for update')}</button>
      </Line>
      <section>
        <h3>{t('Notifications')}</h3>
        <Switch id="lowBattery" label={t('Low battery')} />
        <Switch id="lockKeys" label={t('Caps/Num/Scroll lock')} />
        <Switch id="micMute" label={t('Mic mute/unmute')} />
      </section>
    </div>
  );
}
