import { describe, expect, it } from 'vitest';
import { appInFront } from './adapt';

describe('the application the ring adapts to', () => {
  const names = new Map([['com.apple.safari', 'Safari'], ['com.apple.mail', 'Mail']]);

  it('is found by the id the system gives', () => expect(appInFront(['com.apple.Safari'], names, ['Safari'])).toBe('Safari'));
  it('is found by its own name, for one added by hand', () => expect(appInFront(['zoom'], names, ['Zoom'])).toBe('Zoom'));
  it('is none where that application has no ring or profile', () => expect(appInFront(['com.apple.mail'], names, ['Safari'])).toBeNull());
});
