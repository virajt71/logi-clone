import { useState, type ReactNode } from 'react';
import { Icons } from '../../components/art';
import { Badge } from '../../components/Badge';
import { Popover } from '../../components/Popover';
import { TopBar } from '../../components/TopBar';
import { DEVICES, PAGES } from '../../devices';
import { t } from '../../i18n';
import { currentSection, useNav } from '../../store/nav';
import { FlowScreen } from '../flow/FlowScreen';
import { AddDeviceScreen } from '../pages/AddDeviceScreen';
import { AppSettingsScreen } from '../pages/AppSettingsScreen';
import { SmartActionsScreen } from '../pages/SmartActionsScreen';
import { RingPage } from '../ring/RingPage';
import { BacklightingScreen } from './BacklightingScreen';
import { ButtonsScreen } from './ButtonsScreen';
import { PickerHeader } from './ActionPicker';
import { DeviceSettings } from './DeviceSettings';
import { EasySwitchScreen } from './EasySwitchScreen';
import { KeysScreen } from './KeysScreen';
import { PointScrollScreen } from './PointScrollScreen';

/** How each section is named on its tab; the section's own name is what is remembered. */
const TABS: Record<string, string> = {
  BUTTONS: 'Buttons', 'POINT AND SCROLL': 'Scroll', FLOW: 'Flow',
  KEYS: 'Keys', BACKLIGHTING: 'Light', 'EASY-SWITCH': 'Easy-Switch'
};

/** Shell shared by device screens and top-bar pages: a bar with back, the title and the device's tabs. */
export function SectionScreen() {
  const { route, sections, selectSection, back } = useNav();
  const [settings, setSettings] = useState(false);
  if (route.screen === 'home') return null;
  // The ring editor draws its own bar.
  if (route.screen === 'page' && route.id === 'actions-ring') return <RingPage />;
  const device = route.screen === 'device' ? DEVICES[route.id] : null;
  const current = currentSection(sections, route.id);

  const content: ReactNode =
    route.screen === 'page' ? (
      route.id === 'smart-actions' ? <SmartActionsScreen />
        : route.id === 'settings' ? <AppSettingsScreen />
        : <AddDeviceScreen />
    ) : current === 'BUTTONS' ? <ButtonsScreen />
      : current === 'POINT AND SCROLL' ? <PointScrollScreen />
      : current === 'FLOW' ? <FlowScreen />
      : current === 'KEYS' ? <KeysScreen />
      : current === 'BACKLIGHTING' ? <BacklightingScreen />
      : <EasySwitchScreen />;

  const title = device ? device.name : t(route.screen === 'page' && route.id === 'settings' ? 'Settings' : PAGES[route.id as keyof typeof PAGES].title);
  return (
    <main className="section-screen">
      <TopBar title={title} large={device?.id === 'mouse'} onBack={back}>
        {device && (
          <>
            <nav className="tabs" aria-label={device.name}>
              {device.sections.map((s) => (
                <button key={s} aria-current={s === current ? 'page' : undefined} onClick={() => selectSection(route.id, s)}>{t(TABS[s]!)}</button>
              ))}
            </nav>
            <div className="topbar-end">
              <Badge device={device} />
              <button className="round" data-anchor="device-settings" aria-label={t('Settings')} title={t('Settings')}
                aria-expanded={settings} onClick={() => setSettings(!settings)}>{Icons.gear}</button>
            </div>
          </>
        )}
      </TopBar>
      <div className="content">{content}</div>
      {device && settings && (
        <Popover anchor="[data-anchor=device-settings]" label={t('Settings')} below alone onClose={() => setSettings(false)}>
          <PickerHeader title={t('Settings')} onClose={() => setSettings(false)} />
          <DeviceSettings key={device.id} id={device.id} />
        </Popover>
      )}
    </main>
  );
}
