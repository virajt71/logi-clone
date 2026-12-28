import { useState } from 'react';
import { DeviceArt, Icons } from '../../components/art';
import { Popover } from '../../components/Popover';
import { PickerHeader } from '../device/ActionPicker';
import { AppSettings } from '../pages/AppSettings';
import { Badge } from '../../components/Badge';
import { DEVICES, type PageId } from '../../devices';
import { t } from '../../i18n';
import { useDeviceSettings } from '../../store/deviceSettings';
import { useNav } from '../../store/nav';

export function HomeScreen() {
  const open = useNav((s) => s.open);
  const removed = useDeviceSettings((s) => s.removed);
  const [settings, setSettings] = useState(false);
  const page = (id: PageId, label: string, icon: React.ReactNode) => (
    <button className="round" aria-label={t(label)} title={t(label)} onClick={() => open({ screen: 'page', id })}>{icon}</button>
  );

  return (
    <main className="home">
      <header className="topbar">
        <h1 className="brand">Logi Clone</h1>
        <nav className="topbar-end" aria-label={t('Main')}>
          {page('smart-actions', 'Smart Actions', Icons.smartActions)}
          {page('actions-ring', 'Actions Ring', Icons.actionsRing)}
          {page('add-device', 'Add Device', Icons.plus)}
          <button className="round" data-anchor="app-settings" aria-label={t('Settings')} title={t('Settings')}
            aria-expanded={settings} onClick={() => setSettings(!settings)}>{Icons.gear}</button>
        </nav>
      </header>
      <ul className="devices">
        {Object.values(DEVICES).filter((d) => !removed.includes(d.id)).map((d) => (
          <li key={d.id} className={d.id}>
            <button className="device-card" aria-label={d.name} onClick={() => open({ screen: 'device', id: d.id })}>
              <span className="device-picture"><DeviceArt id={d.id} /></span>
              <span className="device-line">
                <strong>{d.name}</strong>
                <Badge device={d} />
              </span>
            </button>
          </li>
        ))}
      </ul>
      {settings && (
        <Popover anchor="[data-anchor=app-settings]" label={t('Settings')} below alone onClose={() => setSettings(false)}>
          <PickerHeader title={t('Settings')} onClose={() => setSettings(false)} />
          <AppSettings />
        </Popover>
      )}
    </main>
  );
}
