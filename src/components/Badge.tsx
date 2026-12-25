import type { Device } from '../devices';
import { Icons } from './art';

export function Badge({ device }: { device: Device }) {
  return (
    <span className="device-badge">
      {device.battery !== null && <span>{device.battery}%</span>}
      <span className="battery">{Icons.battery}</span>
      {Icons.bluetooth}
    </span>
  );
}
