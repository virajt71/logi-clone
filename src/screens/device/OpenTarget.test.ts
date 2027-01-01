import { describe, expect, it } from 'vitest';
import { webAddress } from './OpenTarget';

describe('a web address typed for a button', () => {
  it('is given a scheme where it has none', () => expect(webAddress(' example.com/a ')).toBe('https://example.com/a'));
  it('is kept as typed where it is a web or mail address', () => expect(webAddress('mailto:a@b.test')).toBe('mailto:a@b.test'));
  it('is refused for anything else', () => {
    for (const bad of ['', 'two words', 'file:///bin/sh', 'javascript:alert(1)']) expect(webAddress(bad)).toBeUndefined();
  });
});
