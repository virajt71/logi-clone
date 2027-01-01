import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { KEYS } from '../../shared/catalog/keyboard';
import { DeviceHelper } from './helper';

const FAKE = path.join(__dirname, '../../scripts/fake-helper.mjs');

// The script is run by its first line, which Windows does not read.
describe.skipIf(process.platform === 'win32')('the fake device helper', () => {
  let helper: DeviceHelper;
  afterEach(() => helper.dispose());

  const start = async () => {
    helper = new DeviceHelper(FAKE, () => {});
    helper.start();
    await vi.waitFor(() => expect(helper.devices).toHaveLength(2));
  };

  it('reports a mouse, a keyboard and a receiver', async () => {
    await start();
    expect(helper.devices.map((d) => d.kind)).toEqual(['mouse', 'keyboard']);
    await vi.waitFor(() => expect(helper.receivers).toHaveLength(1));
  });

  it('says which keys can be remapped, as a real keyboard does', async () => {
    await start();
    const remappable = helper.devices[1].keyboard!.remappable;
    expect(KEYS.map((k) => k.id).filter((id) => !remappable.includes(id))).toEqual([]);
  });

  it('keeps a change to the backlight', async () => {
    await start();
    expect(await helper.setBacklight({ level: 2 })).toBeNull();
    await vi.waitFor(() => expect(helper.devices[1].keyboard?.backlight?.level).toBe(2));
  });

  it('says which devices were sent to another computer', async () => {
    await start();
    const moves = helper.devices.map((d) => ({ unit: d.id, host: 1 }));
    expect(await helper.switchHosts(moves)).toEqual({ error: null, moved: moves.map((m) => m.unit) });
  });
});
