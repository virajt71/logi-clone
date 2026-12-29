import { afterEach, describe, expect, it, vi } from 'vitest';
import { Arranger } from './arranger';
import { kscreenArgs, monitorSystem, parseKScreen, parseWindows, type MonitorSystem } from './monitors';
import type { Change, Monitor } from '../../shared/flow/arrange';

const output = (name: string, x: number, rotation: number) => ({
  name, enabled: true, connected: true, pos: { x, y: 0 }, scale: 1, rotation, currentModeId: '1', modes: [{ id: '1', size: { width: 2560, height: 1080 } }]
});

const system = () => {
  let monitors: Monitor[] = [{ id: 'A', label: 'A', x: 0, y: 0, width: 1920, height: 1080, rot: 0 }, { id: 'B', label: 'B', x: 1920, y: 0, width: 1920, height: 1080, rot: 0 }];
  const writes: Change[][] = [];
  const s: MonitorSystem = {
    read: async () => monitors,
    write: async (changes) => {
      writes.push(changes);
      monitors = monitors.map((m) => ({ ...m, ...changes.find((c) => c.id === m.id) }));
      return null;
    }
  };
  return { s, writes, now: () => monitors };
};

afterEach(() => vi.useRealTimers());

describe('the system\'s monitors', () => {
  it('reads KScreen, a turned monitor as tall', () => {
    const list = parseKScreen(JSON.stringify({ outputs: [output('eDP-1', 0, 1), output('HDMI-A-1', 2560, 2), { ...output('DP-9', 0, 1), enabled: false }] }))!;
    expect(list.map((m) => [m.label, m.width, m.height, m.rot])).toEqual([['Built-in screen', 2560, 1080, 0], ['HDMI-A-1', 1080, 2560, 90]]);
    expect(parseKScreen('nonsense')).toBeNull();
    expect(kscreenArgs([{ id: 'HDMI-A-1', x: 5, y: 0, rot: 90 }])).toEqual(['output.HDMI-A-1.rotation.left', 'output.HDMI-A-1.position.5,0']);
  });

  it('reads what Windows answers', () => {
    expect(parseWindows('[{"id":"\\\\\\\\.\\\\DISPLAY1","primary":true,"x":0,"y":0,"width":1080,"height":1920,"turns":1}]')![0])
      .toMatchObject({ rot: 90, primary: true, width: 1080 });
  });

  it('offers nothing where the desktop cannot be changed', async () => {
    expect(await monitorSystem('linux', 'GNOME').read()).toBeNull();
  });

  it('puts the monitors back unless the change is kept in time', async () => {
    vi.useFakeTimers();
    const { s, now } = system();
    const arranger = new Arranger(s, 1000);
    expect(await arranger.apply([{ id: 'B', x: 0, y: 1080, rot: 0 }])).toBeNull();
    expect(now()[1]!.y).toBe(1080);
    expect(await arranger.apply([{ id: 'B', x: 0, y: 0, rot: 0 }])).toMatch(/waiting/);
    await vi.advanceTimersByTimeAsync(1000);
    expect([now()[1]!.x, now()[1]!.y]).toEqual([1920, 0]);

    await arranger.apply([{ id: 'B', x: 0, y: 1080, rot: 0 }]);
    arranger.keep();
    await vi.advanceTimersByTimeAsync(5000);
    expect(now()[1]!.y).toBe(1080);
  });

  it('refuses a monitor that is not there', async () => {
    const { s, writes } = system();
    expect(await new Arranger(s).apply([{ id: 'Z', x: 0, y: 0, rot: 0 }])).toMatch(/changed/);
    expect(writes).toEqual([]);
  });
});
