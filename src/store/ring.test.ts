import { beforeEach, describe, expect, it } from 'vitest';
import {
  addProfile, deleteProfile, duplicateProfile, INITIAL, moveSlot, profileOf, redo, removeProfile, renameProfile, setSlot, undo, useHistory, useRing
} from './ring';

const slots = () => profileOf(useRing.getState(), '')!.slots;

describe('actions ring', () => {
  beforeEach(() => {
    useRing.setState(INITIAL);
    useHistory.setState({ past: [], future: [] });
  });

  it('moves only onto an empty slot, as one undo step', () => {
    moveSlot('default', 0, 1);
    expect(slots()[1]).toBe('Screenshot');
    expect(useHistory.getState().past).toHaveLength(0);
    setSlot('default', 1, null);
    moveSlot('default', 0, 1);
    expect(slots().slice(0, 2)).toEqual([null, 'Play/Pause']);
    undo();
    expect(slots().slice(0, 2)).toEqual(['Play/Pause', null]);
    redo();
    expect(slots()[1]).toBe('Play/Pause');
  });

  it('drops the redo steps after a new edit', () => {
    setSlot('default', 0, 'Copy');
    undo();
    setSlot('default', 0, 'Paste');
    expect(useHistory.getState().future).toEqual([]);
  });

  it('suffixes copied names and rejects duplicate renames', () => {
    duplicateProfile('default');
    expect(profileOf(useRing.getState(), '')!.name).toBe('Default General Profile (1)');
    const id = addProfile(null, 'Work');
    expect(renameProfile(id, 'Default General Profile')).toBe(false);
    expect(renameProfile(id, '  ')).toBe(false);
    expect(renameProfile(id, 'Home')).toBe(true);
  });

  it('never removes the last general profile', () => {
    removeProfile('default');
    expect(useRing.getState().profiles).toHaveLength(1);
    const zoom = addProfile('Zoom', 'Zoom Profile');
    removeProfile(zoom);
    expect(profileOf(useRing.getState(), 'Zoom')).toBeUndefined();
  });

  it('deletes a profile along with its undo steps', async () => {
    const zoom = addProfile('Zoom', 'Zoom Profile');
    setSlot(zoom, 0, 'Copy');
    await deleteProfile(zoom);
    expect(profileOf(useRing.getState(), 'Zoom')).toBeUndefined();
    expect(useHistory.getState().past).toHaveLength(0);
  });

  it('keeps everything when saving the deletion fails, and can retry', async () => {
    const zoom = addProfile('Zoom', 'Zoom Profile');
    setSlot(zoom, 0, 'Copy');
    const storage = useRing.persist.getOptions().storage!;
    useRing.persist.setOptions({ storage: { ...storage, setItem: () => { throw new Error('disk full'); } } });
    await expect(deleteProfile(zoom)).rejects.toThrow('disk full');
    expect(profileOf(useRing.getState(), 'Zoom')?.id).toBe(zoom);
    expect(useHistory.getState().past).toHaveLength(1);
    useRing.persist.setOptions({ storage });
    await deleteProfile(zoom);
    expect(profileOf(useRing.getState(), 'Zoom')).toBeUndefined();
  });
});
