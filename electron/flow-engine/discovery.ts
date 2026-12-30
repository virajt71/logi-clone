import dgram from 'node:dgram';
import os from 'node:os';

export interface Beacon {
  t: 'beacon';
  v: 1;
  id: string;
  name: string;
  port: number;
  fp: string;
}

export interface Sighting extends Beacon {
  address: string;
}

export interface DiscoveryOptions {
  port?: number;
  intervalMs?: number;
  /** Where beacons are sent. Defaults to the broadcast address of every IPv4 interface. */
  target?: string;
  /** The socket failed after it was listening. */
  onError?: (error: Error) => void;
}

/**
 * Directed broadcast address of each external IPv4 interface. 255.255.255.255 only leaves through
 * the default route, so a LAN behind another interface (VPN up, second NIC) would not hear us.
 */
export function broadcastAddresses(interfaces = os.networkInterfaces()): string[] {
  const found = new Set<string>();
  for (const a of Object.values(interfaces).flatMap((list) => list ?? [])) {
    // /31 and /32 (point-to-point, VPN) have no broadcast address.
    if (a.family !== 'IPv4' || a.internal || Number(a.cidr?.split('/')[1]) > 30) continue;
    const mask = a.netmask.split('.').map(Number);
    found.add(a.address.split('.').map((octet, i) => Number(octet) | (~mask[i] & 255)).join('.'));
  }
  return found.size ? [...found] : ['255.255.255.255'];
}

/** UDP beacons: announce ourselves and report others. Beacons are hints only (see docs/design/flow-protocol.md). */
export class Discovery {
  private socket: dgram.Socket | null = null;
  private timer: ReturnType<typeof setInterval> | null = null;

  constructor(
    private readonly self: Omit<Beacon, 't' | 'v'>,
    private readonly onSighting: (s: Sighting) => void,
    private readonly opts: DiscoveryOptions = {}
  ) {}

  start(): Promise<void> {
    const port = this.opts.port ?? 47801;
    const { target } = this.opts;
    const socket = dgram.createSocket({ type: 'udp4', reuseAddr: true });
    this.socket = socket;
    socket.on('message', (msg, rinfo) => {
      const b = parseBeacon(msg);
      if (b && b.id !== this.self.id) this.onSighting({ ...b, address: rinfo.address });
    });
    let listening = false;
    socket.on('error', (e) => { if (listening) this.opts.onError?.(e); });
    return new Promise((resolve, reject) => {
      socket.once('error', reject);
      socket.bind(port, () => {
        socket.removeListener('error', reject);
        listening = true;
        try { socket.setBroadcast(true); } catch { /* not fatal */ }
        const send = () => {
          const payload = Buffer.from(JSON.stringify({ t: 'beacon', v: 1, ...this.self }));
          // Re-read every time: interfaces come and go (Wi-Fi roaming, VPN, dock).
          for (const to of target ? [target] : broadcastAddresses()) socket.send(payload, port, to, () => {});
        };
        send();
        this.timer = setInterval(send, this.opts.intervalMs ?? 1000);
        resolve();
      });
    });
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = null;
    try { this.socket?.close(); } catch { /* already closed */ }
    this.socket = null;
  }
}

const SHA256_HEX = /^[0-9a-f]{64}$/i;

export function parseBeacon(msg: Buffer): Beacon | null {
  if (msg.length > 1024) return null;
  try {
    const b = JSON.parse(msg.toString('utf8'));
    if (b?.t === 'beacon' && b.v === 1 &&
        typeof b.id === 'string' && b.id.length > 0 && b.id.length <= 64 &&
        typeof b.name === 'string' && b.name.length > 0 &&
        Number.isInteger(b.port) && b.port > 0 && b.port < 65536 &&
        typeof b.fp === 'string' && SHA256_HEX.test(b.fp)) {
      return { t: 'beacon', v: 1, id: b.id, name: b.name.slice(0, 64), port: b.port, fp: b.fp.toLowerCase() };
    }
  } catch { /* garbage */ }
  return null;
}
