import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { describe, expect, it, vi } from 'vitest';
import { FileStore } from './store';

describe('FileStore', () => {
  it('rejects corrupt or mismatched identity files and filters bad pinned peers', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tactile-flow-store-'));
    try {
      const store = new FileStore(dir);
      fs.writeFileSync(path.join(dir, 'identity.json'), '{not json');
      expect(store.loadIdentity()).toBeNull();

      fs.writeFileSync(path.join(dir, 'identity.json'), JSON.stringify({
        id: '1', name: 'host', cert: 'not-a-cert', key: 'k', fp: 'wrong'
      }));
      expect(store.loadIdentity()).toBeNull();

      fs.writeFileSync(path.join(dir, 'pinned.json'), JSON.stringify([
        { id: 'peer-1', name: 'Desk', fp: 'abc' },
        { id: '', name: 'Bad', fp: 'def' },
        { id: 'peer-2', name: 123, fp: 'ghi' },
        null
      ]));
      expect(store.loadPinned()).toEqual([{ id: 'peer-1', name: 'Desk', fp: 'abc' }]);

      store.savePinned([{ id: 'peer-3', name: 'Laptop', fp: 'xyz' }]);
      expect(store.loadPinned()).toEqual([{ id: 'peer-3', name: 'Laptop', fp: 'xyz' }]);
      expect(fs.readdirSync(dir).some((f) => f.endsWith('.tmp'))).toBe(false);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });

  it('keeps a broken file aside and says which was damaged', () => {
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'tactile-flow-store-'));
    try {
      const report = vi.fn();
      const store = new FileStore(dir, report);
      fs.writeFileSync(path.join(dir, 'pinned.json'), '[{');
      fs.writeFileSync(path.join(dir, 'identity.json'), '{}');
      expect(store.loadPinned()).toEqual([]);
      expect(store.loadIdentity()).toBeNull();
      expect(store.damaged('identity.json')).toBe(true);
      expect(store.damaged('channels.json')).toBe(false);
      expect(report).toHaveBeenCalledTimes(2);
      expect(fs.readdirSync(dir).filter((f) => f.includes('.corrupt-'))).toHaveLength(2);
    } finally {
      fs.rmSync(dir, { recursive: true, force: true });
    }
  });
});
