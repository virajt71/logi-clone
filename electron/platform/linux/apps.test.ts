import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterAll, describe, expect, it } from 'vitest';
import { appFromFile, listApps, parseDesktop } from './apps';

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'apps-'));
afterAll(() => fs.rmSync(root, { recursive: true, force: true }));
const write = (file: string, text: string) => {
  fs.mkdirSync(path.dirname(path.join(root, file)), { recursive: true });
  fs.writeFileSync(path.join(root, file), text);
};
const entry = (name: string, extra = '') => `[Desktop Entry]\nType=Application\nName=${name}\nIcon=${name.toLowerCase()}\n${extra}`;

describe('installed applications', () => {
  it('skips what a menu would not show', () => {
    expect(parseDesktop(entry('A'), ['KDE'])).toEqual({ name: 'A', icon: 'a', windowIds: [] });
    for (const extra of ['NoDisplay=true', 'Hidden=true', 'OnlyShowIn=GNOME;', 'NotShowIn=KDE;']) {
      expect(parseDesktop(entry('A', extra), ['KDE'])).toBeNull();
    }
    expect(parseDesktop('[Desktop Entry]\nType=Link\nName=A', [])).toBeNull();
    expect(parseDesktop(' [Desktop Entry]\n  Name=B\n#  Icon=x\n  Type=Application', [])).toEqual({ name: 'B', icon: '', windowIds: [] });
    // keys of a later action group must not overwrite the main entry
    expect(parseDesktop(entry('A', '[Desktop Action new]\nName=New window'), [])?.name).toBe('A');
  });

  it.skipIf(process.platform === 'win32')('lets an earlier directory override a later one and finds themed icons', () => {
    write('user/applications/hidden.desktop', entry('Gone', 'Hidden=true'));
    write('sys/applications/hidden.desktop', entry('Gone'));
    write('sys/applications/zed.desktop', entry('Zed'));
    write('sys/applications/sub/amp.desktop', entry('Amp'));
    write('config/kdeglobals', '[General]\nx=1\n[Icons]\nTheme=fancy\n');
    write('sys/icons/fancy/index.theme', '[Icon Theme]\nInherits=base\n');
    write('sys/icons/base/apps/scalable/amp.svg', '<svg/>');
    write('sys/icons/hicolor/48x48/apps/zed.png', 'png');

    const apps = listApps({ XDG_CONFIG_HOME: path.join(root, 'config') }, root, [path.join(root, 'user'), path.join(root, 'sys')]);

    expect(apps.map((a) => a.name)).toEqual(['Amp', 'Zed']);
    expect(apps[0]!.icon).toMatch(/^data:image\/svg\+xml;base64,/);
    expect(apps[1]!.icon).toMatch(/^data:image\/png;base64,/);
  });

  it.skipIf(process.platform === 'win32')('takes the theme from the KDE defaults when the user has not chosen one', () => {
    write('other/kdeglobals', '[General]\nx=1\n');
    write('other/kdedefaults/kdeglobals', '[Icons]\nTheme=fancy\n');
    const apps = listApps({ XDG_CONFIG_HOME: path.join(root, 'other') }, root, [path.join(root, 'sys')]);
    expect(apps.find((a) => a.name === 'Amp')?.icon).toBeDefined();
  });

  it.skipIf(process.platform === 'win32')('reads the icons again only when an application or the theme changed', () => {
    write('cached/applications/one.desktop', entry('One'));
    const env = { XDG_CONFIG_HOME: path.join(root, 'cached-config') };
    const dirs = [path.join(root, 'cached')];
    const list = () => listApps(env, root, dirs);
    const first = list();
    expect(list()).toBe(first);

    write('cached/applications/two.desktop', entry('Two'));
    const added = list();
    expect(added.map((a) => a.name)).toEqual(['One', 'Two']);

    write('cached/applications/two.desktop', entry('Renamed'));
    fs.utimesSync(path.join(root, 'cached/applications/two.desktop'), new Date(), new Date(Date.now() + 5000));
    const renamed = list();
    expect(renamed.map((a) => a.name)).toEqual(['One', 'Renamed']);

    write('cached-config/kdeglobals', '[Icons]\nTheme=fancy\n');
    expect(list()).not.toBe(renamed);
  });

  it('names a picked program after its file', () => {
    expect(appFromFile('/opt/Tool.AppImage')).toEqual({ name: 'Tool' });
  });
});
