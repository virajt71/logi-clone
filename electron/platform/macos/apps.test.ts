import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { bundlesUnder, listable, listBundles, plistString } from './apps';

const plist = (id: string) => `<dict>\n\t<key>CFBundleIdentifier</key>\n\t<string>${id}</string>\n</dict>`;

describe('macOS applications', () => {
  let root: string;
  const make = (rel: string) => fs.mkdirSync(path.join(root, rel), { recursive: true });
  beforeEach(() => { root = fs.mkdtempSync(path.join(os.tmpdir(), 'apps-')); });
  afterEach(() => fs.rmSync(root, { recursive: true, force: true }));

  it('finds bundles in folders and their subfolders, not inside other bundles', () => {
    make('A.app/Contents/Helper.app');
    make('Vendor/Tool/B.app');
    make('Vendor/notes.txt');
    expect(bundlesUnder(root).map((p) => path.relative(root, p).split(path.sep).join('/')).sort()).toEqual(['A.app', 'Vendor/Tool/B.app']);
    expect(bundlesUnder(path.join(root, 'missing'))).toEqual([]);
  });

  it('keeps only what a person would open from the search results', () => {
    expect(listable('/opt/homebrew/Caskroom/x/1.0/X.app')).toBe(true);
    expect(listable('/Applications/X.app/Contents/Library/Y.app')).toBe(false);
    expect(listable('/System/Library/CoreServices/Siri.app')).toBe(false);
    expect(listable('/Users/me/Library/Developer/Z.app')).toBe(false);
  });

  it('reads a string from an XML property list', () => {
    expect(plistString(plist('a.b &amp; c'), 'CFBundleIdentifier')).toBe('a.b & c');
    expect(plistString(plist('x'), 'CFBundleName')).toBeUndefined();
  });

  it('lists one of each bundle id, named by its file and sorted', async () => {
    const info = async (p: string) => plist(p.includes('Zed') ? 'dev.zed' : 'com.apple.safari');
    const found = await listBundles(['/Applications/Zed.app', '/Applications/Safari.app', '/elsewhere/Safari copy.app'], info);
    expect(found).toEqual([
      { name: 'Safari', id: 'com.apple.safari', path: '/Applications/Safari.app' },
      { name: 'Zed', id: 'dev.zed', path: '/Applications/Zed.app' }
    ]);
  });

  it('keeps a bundle whose property list cannot be read', async () => {
    const found = await listBundles(['/Applications/Odd.app'], async () => { throw new Error('none'); });
    expect(found).toEqual([{ name: 'Odd', id: undefined, path: '/Applications/Odd.app' }]);
  });
});
