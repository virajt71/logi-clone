import type { ReactNode } from 'react';
import { Icons } from '../../components/art';
import { Badge } from '../../components/Badge';
import { DEVICES, PAGES } from '../../devices';
import { currentSection, useNav } from '../../store/nav';
import { ButtonsScreen } from './ButtonsScreen';
import { RingPage } from '../ring/RingPage';
import { AddDeviceScreen } from '../pages/AddDeviceScreen';
import { AppSettingsScreen } from '../pages/AppSettingsScreen';
import { SmartActionsScreen } from '../pages/SmartActionsScreen';
import { FlowScreen } from '../flow/FlowScreen';
import { BacklightingScreen } from './BacklightingScreen';
import { DeviceSettingsScreen } from './DeviceSettingsScreen';
import { EasySwitchScreen } from './EasySwitchScreen';
import { KeysScreen } from './KeysScreen';
import { MENU_ICONS } from '../../components/menuIcons';
import { PointScrollScreen } from './PointScrollScreen';
import { t } from '../../i18n';

/** Shell shared by device screens (spec 3.4) and top-bar pages: back arrow, title, left menu, content. */
export function SectionScreen() {
  const { route, sections, selectSection, back } = useNav();
  if (route.screen === 'home') return null;
  const device = route.screen === 'device' ? DEVICES[route.id] : null;
  const { title, sections: menu } = route.screen === 'device'
    ? { title: DEVICES[route.id].name, sections: DEVICES[route.id].sections }
    : PAGES[route.id];
  const current = currentSection(sections, route.id);

  const content: ReactNode =
    route.screen === 'page' ? (
      route.id === 'actions-ring' ? <RingPage section={current} />
        : route.id === 'smart-actions' ? <SmartActionsScreen section={current} />
        : route.id === 'settings' ? <AppSettingsScreen section={current} />
        : <AddDeviceScreen />
    ) : current === 'BUTTONS' ? <ButtonsScreen />
      : current === 'POINT AND SCROLL' ? <PointScrollScreen />
      : current === 'FLOW' ? <FlowScreen />
      : current === 'KEYS' ? <KeysScreen />
      : current === 'BACKLIGHTING' ? <BacklightingScreen />
      : current === 'EASY-SWITCH' ? <EasySwitchScreen />
      : <DeviceSettingsScreen key={route.id} id={route.id} />;

  return (
    <main className="section-screen">
      <aside>
        <header>
          <button className="bare" aria-label={t('Back to Home')} onClick={back}>{Icons.back}</button>
          <h1 className={device ? undefined : 'wraps'}>{t(title)}</h1>
        </header>
        {menu.length > 0 && (
          <nav aria-label={t(title)}>
            {menu.map((s) => (
              <button key={s} className="menu-item" aria-current={s === current ? 'page' : undefined}
                onClick={() => selectSection(route.id, s)}>{MENU_ICONS[s]}<span>{t(s)}</span></button>
            ))}
          </nav>
        )}
        {device && <Badge device={device} />}
      </aside>
      <div className="content">{content}</div>
    </main>
  );
}
