import type os from 'node:os';
import { describe, expect, it } from 'vitest';
import { broadcastAddresses, parseBeacon } from './discovery';

const v4 = (address: string, netmask: string, bits: number, internal = false): os.NetworkInterfaceInfo => ({
  family: 'IPv4', address, netmask, internal, mac: '00:00:00:00:00:00', cidr: `${address}/${bits}`
});

describe('broadcastAddresses', () => {
  it('returns one directed broadcast address per external subnet', () => {
    expect(broadcastAddresses({
      lo: [v4('127.0.0.1', '255.0.0.0', 8, true)],
      eth0: [v4('192.168.50.20', '255.255.255.0', 24)],
      wlan0: [v4('10.1.130.7', '255.255.252.0', 22)],
      tun0: [v4('10.8.0.2', '255.255.255.255', 32)]
    })).toEqual(['192.168.50.255', '10.1.131.255']);
  });

  it('falls back to the limited broadcast address', () => {
    expect(broadcastAddresses({})).toEqual(['255.255.255.255']);
  });
});

describe('parseBeacon', () => {
  const validFp = 'a'.repeat(64);
  const encode = (v: unknown) => Buffer.from(JSON.stringify(v), 'utf8');

  it('accepts a valid beacon and lower-cases its fingerprint', () => {
    const parsed = parseBeacon(encode({ t: 'beacon', v: 1, id: 'p1', name: 'PC', port: 47800, fp: validFp.toUpperCase() }));
    expect(parsed).toEqual({ t: 'beacon', v: 1, id: 'p1', name: 'PC', port: 47800, fp: validFp });
  });

  it('rejects malformed fingerprints, ids, names, and ports', () => {
    expect(parseBeacon(encode({ t: 'beacon', v: 1, id: 'p1', name: 'PC', port: 47800, fp: 'short' }))).toBeNull();
    expect(parseBeacon(encode({ t: 'beacon', v: 1, id: '', name: 'PC', port: 47800, fp: validFp }))).toBeNull();
    expect(parseBeacon(encode({ t: 'beacon', v: 1, id: 'p'.repeat(65), name: 'PC', port: 47800, fp: validFp }))).toBeNull();
    expect(parseBeacon(encode({ t: 'beacon', v: 1, id: 'p1', name: '', port: 47800, fp: validFp }))).toBeNull();
    expect(parseBeacon(encode({ t: 'beacon', v: 1, id: 'p1', name: 'PC', port: 0, fp: validFp }))).toBeNull();
  });
});
