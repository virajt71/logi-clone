import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { ConnectedDevice, DeviceBattery, DeviceConnection } from '../../shared/devices';
import type { Device } from '../devices';
import { deviceOf, useConnected } from '../store/connected';
import { useFlow } from '../store/flow';
import { Icons } from './art';
import { t } from '../i18n';

const CONNECTIONS: Record<DeviceConnection, string> = {
  bolt: 'Logi Bolt', unifying: 'Unifying', receiver: 'USB receiver', bluetooth: 'Bluetooth', usb: 'USB cable'
};
const LEVELS = { critical: 'Critical', low: 'Low', good: 'Good', full: 'Full' };
const CHARGING = ['charging', 'charging_fast', 'charging_slow', 'charging_nearly_full', 'recharging', 'almost_full'];

/** The charge in the device's own terms: a percentage, else its level, with whether it is charging. */
export function batteryText(battery: DeviceBattery | null): string | null {
  if (!battery) return null;
  const { percentage, level, status } = battery;
  const charge = percentage !== null ? `${percentage}%` : level ? t(LEVELS[level]) : null;
  if (CHARGING.includes(status)) return charge ? t('{charge}, charging', { charge }) : t('Charging');
  return charge ?? (status === 'full' ? t('Full') : null);
}

/** null for a device that is not connected here: powered off, out of range or switched to another computer. */
export function badgeText(device: ConnectedDevice | null): { battery: string | null; connection: string | null } | null {
  if (!device?.online) return null;
  return { battery: batteryText(device.battery), connection: device.connection && t(CONNECTIONS[device.connection]) };
}

const ICONS: Record<DeviceConnection, ReactNode> = {
  bolt: Icons.bolt, unifying: Icons.unifying, receiver: Icons.receiver, bluetooth: Icons.bluetooth, usb: Icons.cable
};

export interface BadgeSeen {
  found: ConnectedDevice | null;
  away?: string;
  state: string;
}

/** Which of the badge's looks this is; `arriving` is a device that is back but not read yet. */
export function badgeState(found: ConnectedDevice | null, away?: string): string {
  if (!found?.online) return away ? `away:${away}` : 'offline';
  return found.battery ? 'here' : 'arriving';
}

/** How long a state must last to be shown. A switch of computers passes through these two on its way. */
export const holdFor = (state: string) => (state === 'offline' || state === 'arriving' ? 1500 : 0);

/** What to show: the newest, unless it may only be passing and there is something to keep showing. */
export function settle(last: BadgeSeen | null, next: BadgeSeen, waited: string | null): BadgeSeen {
  return !last || !holdFor(next.state) || waited === next.state ? next : last;
}

export function Badge({ device }: { device: Device }) {
  // One memory per device, where the same spot on screen goes on to show another.
  return <SettledBadge key={device.id} device={device} />;
}

function SettledBadge({ device }: { device: Device }) {
  const found = useConnected((s) => deviceOf(s.devices, device.id));
  const away = useFlow((s) => s.snapshot.away?.[device.id]);
  const state = badgeState(found, away);
  const [waited, setWaited] = useState<string | null>(null);
  const last = useRef<BadgeSeen | null>(null);
  useEffect(() => {
    setWaited(null);
    if (!holdFor(state)) return;
    const timer = setTimeout(() => setWaited(state), holdFor(state));
    return () => clearTimeout(timer);
  }, [state]);
  last.current = settle(last.current, { found, away, state }, waited);
  return <BadgeView found={last.current.found} away={last.current.away} />;
}

/** A value not read yet, as when a device has just come back, is left out rather than named as missing. */
export function BadgeView({ found, away }: { found: ConnectedDevice | null; away?: string }) {
  const text = badgeText(found);
  if (!text) {
    // Each look has its own key, so that a change from one to another fades in.
    return <span key={away ?? 'offline'} className="device-badge" title={t('Not connected to this computer')}>{away ? t('On {name}', { name: away }) : t('Offline')}</span>;
  }
  const { battery, connection } = text;
  return (
    <span key="here" className="device-badge">
      {battery && <span className="charge" title={t('Battery')}>{Icons.battery}{battery}</span>}
      {connection && found?.connection && (
        <span className="connection" role="img" aria-label={connection} title={connection}>{ICONS[found.connection]}</span>
      )}
      {!battery && !connection && t('Connected')}
    </span>
  );
}
