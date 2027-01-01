import { beforeEach, describe, expect, it } from 'vitest';
import { addLinkedProfile, addProfile, INITIAL, ringToShow, useRing } from './ring';

const shown = (link: string | null, app: string | null) => ringToShow(useRing.getState(), link, app)?.name;

describe('which ring opens', () => {
  beforeEach(() => {
    useRing.setState(INITIAL, true);
    addProfile('Safari', 'Safari ring');
    addLinkedProfile('mouse:gesture', 'Button ring');
    addLinkedProfile('mouse:gesture@Safari', 'Button in Safari');
  });
  const general = () => INITIAL.profiles[0]!.name;

  it('is the one of the application in front', () => expect(shown(null, 'Safari')).toBe('Safari ring'));
  it('is the general one elsewhere', () => {
    expect(shown(null, 'Mail')).toBe(general());
    expect(shown(null, null)).toBe(general());
  });
  it('prefers the application over a button ring that is not for one', () => {
    expect(shown('mouse:gesture', 'Safari')).toBe('Safari ring');
    expect(shown('mouse:gesture', 'Mail')).toBe('Button ring');
  });
  it('keeps a button ring made for that very application', () => expect(shown('mouse:gesture@Safari', 'Safari')).toBe('Button in Safari'));
  it('ignores the application when Adapt to App is off', () => {
    useRing.setState({ adaptToApp: false });
    expect(shown(null, 'Safari')).toBe(general());
    expect(shown('mouse:gesture', 'Safari')).toBe('Button ring');
  });
});
