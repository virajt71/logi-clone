import { DeviceArt, Icons } from '../../components/art';
import { Badge } from '../../components/Badge';
import { DEVICES, type PageId } from '../../devices';
import { useDeviceSettings } from '../../store/deviceSettings';
import { useNav } from '../../store/nav';
import { greeting } from './greeting';

export function HomeScreen() {
  const open = useNav((s) => s.open);
  const removed = useDeviceSettings((s) => s.removed);
  const page = (id: PageId) => () => open({ screen: 'page', id });

  return (
    <main className="home">
      <header>
        <h1>{greeting(new Date().getHours())}</h1>
        <nav aria-label="Main">
          <button className="bare" onClick={page('add-device')}>{Icons.plus} ADD DEVICE</button>
          <span className="divider" />
          <button className="bare" aria-label="Smart Actions" title="Smart Actions" onClick={page('smart-actions')}>{Icons.smartActions}</button>
          <button className="bare" aria-label="Actions Ring" title="Actions Ring" onClick={page('actions-ring')}>{Icons.actionsRing}</button>
          <span className="divider" />
          <button className="bare" aria-label="Application Settings" title="Application Settings" onClick={page('settings')}>{Icons.gear}</button>
        </nav>
      </header>
      <ul className="devices">
        {Object.values(DEVICES).filter((d) => !removed.includes(d.id)).map((d) => (
          <li key={d.id} className={d.id}>
            <button className="bare tile" aria-label={d.name} onClick={() => open({ screen: 'device', id: d.id })}>
              <DeviceArt id={d.id} />
              <Badge device={d} />
            </button>
          </li>
        ))}
      </ul>
    </main>
  );
}
