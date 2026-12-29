import type { ReactNode } from 'react';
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

export function Badge({ device }: { device: Device }) {
  const found = useConnected((s) => deviceOf(s.devices, device.id));
  const away = useFlow((s) => s.snapshot.away?.[device.id]);
  const text = badgeText(found);
  if (!text) {
    return <span className="device-badge" title={t('Not connected to this computer')}>{away ? t('On {name}', { name: away }) : t('Offline')}</span>;
  }
  const { battery, connection } = text;
  return (
    <span className="device-badge">
      <span className="charge" title={t('Battery')}>{Icons.battery}{battery ?? t('Unavailable')}</span>
      {connection && found?.connection ? (
        <span className="connection" role="img" aria-label={connection} title={connection}>{ICONS[found.connection]}</span>
      ) : (
        <span title={t('Connection')}>{t('Unavailable')}</span>
      )}
    </span>
  );
}
