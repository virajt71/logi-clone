import { useState } from 'react';
import { DeviceArt, Icons } from '../../components/art';
import { Popover } from '../../components/Popover';
import { AppSettings } from '../pages/AppSettings';
import { Badge } from '../../components/Badge';
import { Problems } from '../../components/Problems';
import { DEVICES, type PageId } from '../../devices';
import { useAppearance } from '../../store/appearance';
import { t } from '../../i18n';
import { useDeviceSettings } from '../../store/deviceSettings';
import { useNav } from '../../store/nav';

export function HomeScreen() {
  const open = useNav((s) => s.open);
  const removed = useDeviceSettings((s) => s.removed);
  const [settings, setSettings] = useState(false);
  const view = useAppearance((s) => s.view);
  // While a theme is being made, Home makes room beside the panel so that every change can be seen.
  const making = useAppearance((s) => s.draft !== null);
  const shown = Object.values(DEVICES).filter((d) => !removed.includes(d.id));
  const page = (id: PageId, label: string, icon: React.ReactNode) => (
    <button className="round" aria-label={t(label)} title={t(label)} onClick={() => open({ screen: 'page', id })}>{icon}</button>
  );

  return (
    <main className={making ? 'home making' : 'home'}>
      <header className="topbar">
        <h1 className="brand">Tactile</h1>
        <nav className="topbar-end" aria-label={t('Main')}>
          {page('actions-ring', 'Actions Ring', Icons.actionsRing)}
          {page('add-device', 'Add Device', Icons.plus)}
          <button className="round" data-anchor="app-settings" aria-label={t('Settings')} title={t('Settings')}
            aria-expanded={settings} onClick={() => setSettings(!settings)}>{Icons.gear}</button>
        </nav>
      </header>
      {/* An ordinary wheel moves the row of cards sideways, as a thumb wheel does: onwards, which is leftwards right to left. */}
      <ul className={`devices ${view}`} style={{ '--columns': Math.min(3, Math.max(1, shown.length)) } as React.CSSProperties}
        onWheel={(e) => { if (view === 'cards' && !e.deltaX) e.currentTarget.scrollLeft += document.documentElement.dir === 'rtl' ? -e.deltaY : e.deltaY; }}>
        {shown.map((d) => (
          <li key={d.id} className={d.id}>
            <button className="device-card" aria-label={d.name} onClick={() => open({ screen: 'device', id: d.id })}>
              <span className="device-picture"><DeviceArt id={d.id} /></span>
              <span className="device-line">
                <strong><bdi>{d.name}</bdi></strong>
                <Badge device={d} />
              </span>
            </button>
          </li>
        ))}
      </ul>
      <Problems />
      {settings && (
        <Popover anchor="[data-anchor=app-settings]" label={t('Settings')} below alone onClose={() => setSettings(false)}>
          <AppSettings onClose={() => setSettings(false)} />
        </Popover>
      )}
    </main>
  );
}
