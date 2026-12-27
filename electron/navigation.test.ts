import { expect, it } from 'vitest';
import { devServerUrl } from './navigation';

it('takes a development server only from this computer', () => {
  expect(devServerUrl('http://localhost:5173')).toBe('http://localhost:5173');
  expect(devServerUrl('http://127.0.0.1:5173')).toBe('http://127.0.0.1:5173');
  for (const other of ['https://example.com', 'http://localhost.example.com', 'file:///tmp/page.html', 'nonsense', '']) {
    expect(devServerUrl(other)).toBeUndefined();
  }
});
