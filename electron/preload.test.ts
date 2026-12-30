import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { APPS_CHANNELS } from '../shared/apps';
import { DEVICE_CHANNELS } from '../shared/devices';
import { FLOW_CHANNELS } from '../shared/flow/bridge';
import { HEALTH_CHANNELS } from '../shared/health';
import { NOTIFY_CHANNEL } from '../shared/notify';
import { RING_CHANNELS } from '../shared/ring/bridge';
import { SHARE_CHANNELS } from '../shared/share/bridge';
import { SPOTLIGHT_CHANNELS } from '../shared/spotlight';
import { WINDOW_CHANNELS } from '../shared/window';

describe('preload IPC channel contract', () => {
  it('matches every channel exported from shared/', () => {
    const source = fs.readFileSync(path.join(__dirname, 'preload.ts'), 'utf8');
    const block = /const CH = \{([\s\S]*?)\} as const;/.exec(source)?.[1];
    expect(block).toBeTruthy();
    const preloadValues = [...block!.matchAll(/:\s*'([^']+)'/g)].map((m) => m[1]!).sort();
    const sharedValues = [
      ...Object.values(FLOW_CHANNELS),
      ...Object.values(HEALTH_CHANNELS),
      ...Object.values(RING_CHANNELS),
      ...Object.values(SHARE_CHANNELS),
      ...Object.values(SPOTLIGHT_CHANNELS),
      ...Object.values(WINDOW_CHANNELS),
      ...Object.values(APPS_CHANNELS),
      ...Object.values(DEVICE_CHANNELS),
      NOTIFY_CHANNEL
    ].sort();
    expect(preloadValues).toEqual(sharedValues);
  });
});
