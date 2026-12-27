import { beforeEach, expect, it, vi } from 'vitest';
import { keyboardKeys, mouseButtons, GLOBAL, INITIAL as NOTHING } from './buttons';
import { resetDevice } from './deviceSettings';
import { INITIAL, profileOf, renameProfile, setSlot, useRing } from './ring';
import { deleteLinkedRing, describeLink, ensureRings, tryDescribeLink } from './ringLinks';

const ringOf = (link: string) => useRing.getState().profiles.find((p) => p.link === link)!;
const map = (store: typeof mouseButtons, id: string, profile = GLOBAL) => store.assign(profile, id, { action: 'Show Actions Ring' });

beforeEach(() => {
  useRing.setState(INITIAL);
  mouseButtons.use.setState(NOTHING);
  keyboardKeys.use.setState(NOTHING);
});

it('gives every mapped button and key a ring of its own, starting from the general one', () => {
  setSlot('default', 0, 'Copy');
  map(mouseButtons, 'back');
  map(mouseButtons, 'forward');
  map(keyboardKeys, 'f9');
  keyboardKeys.addApps(['Brave']);
  map(keyboardKeys, 'f9', 'Brave');
  ensureRings();
  const links = ['mouse:back', 'mouse:forward', 'keyboard:f9', 'keyboard:f9@Brave'];
  expect(links.map((l) => ringOf(l).slots[0])).toEqual(['Copy', 'Copy', 'Copy', 'Copy']);

  setSlot(ringOf('mouse:back').id, 0, 'Paste');
  expect(ringOf('mouse:forward').slots[0]).toBe('Copy');
  expect(profileOf(useRing.getState(), '')!.id).toBe('default');
  expect(profileOf(useRing.getState(), '')!.slots[0]).toBe('Copy');
});

it('keeps a ring through unmapping, and drops a device\'s rings when it is reset', () => {
  map(mouseButtons, 'back');
  map(keyboardKeys, 'f9');
  ensureRings();
  setSlot(ringOf('mouse:back').id, 0, 'Paste');
  mouseButtons.assign(GLOBAL, 'back', { action: 'Back' });
  map(mouseButtons, 'back');
  ensureRings();
  expect(useRing.getState().profiles).toHaveLength(3);
  expect(ringOf('mouse:back').slots[0]).toBe('Paste');
  resetDevice('mouse');
  expect(useRing.getState().profiles.map((p) => p.link)).toEqual([undefined, 'keyboard:f9']);
});

it('gives short names, lengthens none, and keeps a name the user chose', () => {
  map(keyboardKeys, 'f5');
  map(keyboardKeys, 'f9');
  map(mouseButtons, 'back');
  useRing.setState((s) => ({ profiles: [...s.profiles,
    { id: 'old', name: 'F9 key', app: null, link: 'keyboard:f9', slots: [] },
    { id: 'mine', name: 'My F5 key', app: null, link: 'keyboard:f5', slots: [] }] }));
  ensureRings();
  expect([ringOf('keyboard:f9').name, ringOf('keyboard:f5').name, ringOf('mouse:back').name]).toEqual(['F9', 'My F5 key', 'Back']);
  renameProfile('old', 'F9 key');
  ensureRings();
  expect(ringOf('keyboard:f9').name).toBe('F9 key');
  expect(describeLink('keyboard:f9').details).toBe('F9 key on MX Mechanical, in all applications');
});

it('deleting one ring releases only its own remap', async () => {
  map(mouseButtons, 'back');
  map(mouseButtons, 'forward');
  map(keyboardKeys, 'f9');
  keyboardKeys.addApps(['Brave']);
  map(keyboardKeys, 'f9', 'Brave');
  ensureRings();
  const others = useRing.getState().profiles.filter((p) => p.link !== 'keyboard:f9');
  await deleteLinkedRing('keyboard:f9');
  ensureRings();
  expect(useRing.getState().profiles).toEqual(others);
  expect(keyboardKeys.use.getState().profiles[GLOBAL]).toEqual({});
  expect(keyboardKeys.use.getState().profiles.Brave!.f9).toEqual({ action: 'Show Actions Ring' });
  expect(Object.keys(mouseButtons.use.getState().profiles[GLOBAL]!)).toEqual(['back', 'forward']);
});

it('keeps the ring and the remap when saving fails', async () => {
  map(mouseButtons, 'back');
  ensureRings();
  const before = useRing.getState().profiles;
  const failing = vi.spyOn(useRing, 'setState').mockImplementationOnce(() => { throw new Error('full'); });
  await expect(deleteLinkedRing('mouse:back')).rejects.toThrow('full');
  failing.mockRestore();
  ensureRings();
  expect(useRing.getState().profiles).toEqual(before);
  expect(mouseButtons.use.getState().profiles[GLOBAL]!.back).toEqual({ action: 'Show Actions Ring' });
});

it('ignores malformed or unknown ring links safely', () => {
  expect(tryDescribeLink('bad-link')).toBeNull();
  expect(tryDescribeLink('mouse:nonexistent')).toBeNull();
  useRing.setState((s) => ({ profiles: [...s.profiles, { id: 'bad', name: 'Bad', app: null, link: 'mouse:missing', slots: [] }] }));
  expect(() => ensureRings()).not.toThrow();
});
