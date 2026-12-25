import type { ReactNode } from 'react';
import { DeviceArt, Icons } from '../../components/art';
import { Badge } from '../../components/Badge';
import { DEVICES, PAGES } from '../../devices';
import { currentSection, useNav } from '../../store/nav';
import { ButtonsScreen } from './ButtonsScreen';
import { RingPage } from '../ring/RingPage';
import { FlowScreen } from '../flow/FlowScreen';
import { BacklightingScreen } from './BacklightingScreen';
import { DeviceSettingsScreen } from './DeviceSettingsScreen';
import { EasySwitchScreen } from './EasySwitchScreen';
import { KeysScreen } from './KeysScreen';
import { PointScrollScreen } from './PointScrollScreen';

/** Shell shared by device screens (spec 3.4) and top-bar pages: back arrow, title, left menu, content. */
export function SectionScreen() {
  const { route, sections, selectSection, back } = useNav();
  if (route.screen === 'home') return null;
  const device = route.screen === 'device' ? DEVICES[route.id] : null;
  const { title, sections: menu } = route.screen === 'device'
    ? { title: DEVICES[route.id].name, sections: DEVICES[route.id].sections }
    : PAGES[route.id];
  const current = currentSection(sections, route.id);

  let content: ReactNode = (
    <div className="placeholder">
      {device && <DeviceArt id={device.id} />}
      <h2>{current || title}</h2>
      <p>This screen is not built yet.</p>
    </div>
  );
  if (current === 'BUTTONS') content = <ButtonsScreen />;
  if (current === 'KEYS') content = <KeysScreen />;
  if (current === 'BACKLIGHTING') content = <BacklightingScreen />;
  if (current === 'EASY-SWITCH') content = <EasySwitchScreen />;
  if (device && current === 'SETTINGS') content = <DeviceSettingsScreen key={device.id} id={device.id} />;
  if (route.id === 'actions-ring') content = <RingPage section={current} />;
  if (current === 'FLOW') content = <FlowScreen />;
  if (current === 'POINT AND SCROLL') content = <PointScrollScreen />;

  return (
    <main className="section-screen">
      <aside>
        <header>
          <button className="bare" aria-label="Back to Home" onClick={back}>{Icons.back}</button>
          <h1>{title}</h1>
        </header>
        {menu.length > 0 && (
          <nav aria-label={title}>
            {menu.map((s) => (
              <button key={s} className="menu-item" aria-current={s === current ? 'page' : undefined}
                onClick={() => selectSection(route.id, s)}>{s}</button>
            ))}
          </nav>
        )}
        {device && <Badge device={device} />}
      </aside>
      <div className="content">{content}</div>
    </main>
  );
}
