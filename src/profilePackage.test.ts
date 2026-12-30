import { strToU8, unzipSync, zipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { exportFileName, readPackage, writePackage } from './profilePackage';
import { DEFAULT_SLOTS } from '../shared/catalog/ring';

const profile = { name: 'Zoom Profile', app: 'Zoom', slots: [...DEFAULT_SLOTS.slice(0, 7), null] };
const entries = () => unzipSync(writePackage(profile));
const json = (value: unknown) => strToU8(JSON.stringify(value));

describe('.lp5 packages', () => {
  it('round-trips a profile with the observed entry names', () => {
    expect(Object.keys(entries()).sort()).toEqual([
      'ApplicationInfo.json', 'ProfileInfo.json', 'metadata/AdvancedInfo.json', 'metadata/LoupedeckPackage.yaml',
      'metadata/ProfilePreview.json'
    ]);
    expect(readPackage(writePackage(profile))).toEqual(profile);
  });

  it('refuses bad files with a reason', () => {
    const good = writePackage(profile);
    const { 'ProfileInfo.json': _info, ...withoutInfo } = entries();
    const cases: [Uint8Array, RegExp][] = [
      [new Uint8Array(), /empty/],
      [strToU8('not a zip at all'), /not a valid/],
      [good.slice(0, good.length / 2), /not a valid/],
      [zipSync(withoutInfo), /ProfileInfo\.json is missing/],
      [zipSync({ ...entries(), 'ProfileInfo.json': strToU8('{') }), /damaged/],
      [zipSync({ ...entries(), 'ProfileInfo.json': json({ deviceType: 'Loupedeck50' }) }), /another device type/],
      [zipSync({ ...entries(), 'ProfileInfo.json': json({ deviceType: 'Loupedeck72' }) }), /Logi Options\+/],
      [zipSync({ ...entries(), 'ProfileInfo.json': json({ deviceType: 'Loupedeck72', tactileSlots: [1] }) }), /slots/]
    ];
    for (const [bytes, reason] of cases) expect(() => readPackage(bytes)).toThrow(reason);
  });

  it('still reads a profile exported under the old name', () => {
    const { 'ProfileInfo.json': info, ...rest } = entries();
    const { tactileSlots, ...fields } = JSON.parse(new TextDecoder().decode(info));
    const old = zipSync({ ...rest, 'ProfileInfo.json': json({ ...fields, logiCloneSlots: ['Logi Clone', ...tactileSlots.slice(1)] }) });
    expect(readPackage(old)).toEqual({ ...profile, slots: ['Tactile', ...profile.slots.slice(1)] });
  });

  it('keeps path characters out of the file name', () => {
    expect(exportFileName('../Work: A/B')).toBe('.._Work_ A_B_ring.lp5');
  });
});
