import { afterEach, describe, expect, it, vi } from 'vitest';
import { DeviceHelper, helperPath } from './helper';

/** A stand-in helper: reports a device, asks for the ring when configured, and exits with its input. */
const FAKE = `
const say = (m) => console.log(JSON.stringify(m));
say({ type: 'devices', devices: [{ name: 'Fake', kind: 'mouse', battery: null }] });
console.log('not json');
require('readline').createInterface({ input: process.stdin }).on('line', (l) => { if (JSON.parse(l).type === 'config') say({ type: 'ring' }); });
`;

let helper: DeviceHelper | undefined;
afterEach(() => helper?.dispose());

describe('DeviceHelper', () => {
  it('passes the configuration on and reads devices and ring requests', async () => {
    const ring = vi.fn();
    helper = new DeviceHelper(process.execPath, ring, ['-e', FAKE]);
    helper.apply({ mouse: {}, keyboard: {} });
    helper.start();
    await vi.waitFor(() => expect(ring).toHaveBeenCalled(), { timeout: 5000 });
    expect(helper.devices.map((d) => d.name)).toEqual(['Fake']);
  });

  it('restarts a helper that dies and gives it the configuration again', async () => {
    const ring = vi.fn();
    // Asks for the ring once it has the configuration, then crashes.
    const crashing = `require('readline').createInterface({ input: process.stdin }).on('line', () => { console.log('{"type":"ring"}'); setTimeout(() => process.exit(1), 20); });`;
    helper = new DeviceHelper(process.execPath, ring, ['-e', crashing]);
    helper.apply({ mouse: {}, keyboard: {} });
    helper.start();
    await vi.waitFor(() => expect(ring.mock.calls.length).toBeGreaterThanOrEqual(2), { timeout: 8000, interval: 100 });
  }, 10_000);

  it('starts afresh when asked to, and writes the configuration again', async () => {
    const ring = vi.fn();
    helper = new DeviceHelper(process.execPath, ring, ['-e', FAKE]);
    helper.apply({ mouse: {}, keyboard: {} });
    helper.start();
    await vi.waitFor(() => expect(ring).toHaveBeenCalledTimes(1), { timeout: 5000 });
    helper.restart();
    await vi.waitFor(() => expect(ring).toHaveBeenCalledTimes(2), { timeout: 8000, interval: 100 });
  }, 10_000);

  it('passes on the pointer effect going down and up, and lets go when the helper dies', async () => {
    const seen: boolean[] = [];
    const script = `console.log('{"type":"spotlight","down":true}'); setTimeout(() => process.exit(1), 50);`;
    helper = new DeviceHelper(process.execPath, () => {}, ['-e', script]);
    helper.onSpotlight = (down) => seen.push(down);
    helper.start();
    await vi.waitFor(() => expect(seen.slice(0, 2)).toEqual([true, false]), { timeout: 5000 });
  });

  it('is gone once disposed, even one that ignores its closing input', async () => {
    const stubborn = `console.log('{"type":"ring"}'); setInterval(() => {}, 1000);`;
    const ring = vi.fn();
    helper = new DeviceHelper(process.execPath, ring, ['-e', stubborn]);
    helper.start();
    await vi.waitFor(() => expect(ring).toHaveBeenCalled(), { timeout: 5000 });
    const before = Date.now();
    await helper.dispose(200);
    expect(Date.now() - before).toBeGreaterThanOrEqual(150);
    await helper.dispose();
  });

  it('passes a problem the helper reports on, and takes it back when the helper dies', async () => {
    const seen: [string, string | null][] = [];
    const script = `console.log('{"type":"hello","protocol":1}'); console.log('{"type":"problem","id":"uinput","area":"input","message":"none"}'); setTimeout(() => process.exit(1), 50);`;
    helper = new DeviceHelper(process.execPath, () => {}, ['-e', script]);
    helper.onProblem = (id, problem) => seen.push([id, problem?.message ?? null]);
    helper.start();
    await vi.waitFor(() => expect(seen.slice(0, 3)).toEqual([['helper-version', null], ['uinput', 'none'], ['uinput', null]]), { timeout: 5000 });
  });

  it('says so when the helper speaks another version', async () => {
    const seen: [string, string | null][] = [];
    const script = `console.log('{"type":"devices","devices":[]}'); setInterval(() => {}, 1000);`;
    helper = new DeviceHelper(process.execPath, () => {}, ['-e', script]);
    helper.onProblem = (id, problem) => seen.push([id, problem?.message ?? null]);
    helper.start();
    await vi.waitFor(() => expect(seen).toEqual([['helper-version', 'Rebuild the device helper: it does not match this version of the app.']]), { timeout: 5000 });
  });

  it('does nothing without a binary', () => {
    helper = new DeviceHelper(null, () => {});
    helper.start();
    expect(helper.devices).toEqual([]);
    expect(helperPath('/nowhere', 'off')).toBeNull();
    expect(helperPath('/nowhere', '/nowhere/helper')).toBeNull();
  });
});
