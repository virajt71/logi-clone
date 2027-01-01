#!/usr/bin/env node
// A stand-in for hidpp-helper, for trying the app without devices or on a system the helper is not written for.
// It speaks the same JSON lines, and nothing it is told reaches any hardware.
// Use: TACTILE_HIDPP_HELPER="$PWD/scripts/fake-helper.mjs" npm start
import { createInterface } from 'node:readline';

const send = (message) => process.stdout.write(`${JSON.stringify(message)}\n`);

const backlight = {
  on: true, auto: false, level: 4, levels: 8, duration: 30, batterySaving: false, effect: 0, effects: [0, 1, 2],
  autoSupported: true, manualSupported: true, batterySavingSupported: true
};
// The keys of shared/catalog/keyboard.ts.
const remappable = [
  ...Array.from({ length: 12 }, (_, i) => `f${i + 1}`), 'light', 'volume-up', 'top1', 'top2', 'top3', 'top4',
  'insert', 'home', 'page-up', 'end', 'page-down'
];
const keyboard = {
  serial: 'FAKE-KEYBOARD', backlight, remappable, disableable: ['num-lock', 'caps-lock', 'scroll-lock', 'insert', 'super'], disabled: [],
  standardFKeys: false, osLayout: false,
  hosts: [
    { paired: true, name: 'This computer', connection: 'bolt', active: true },
    { paired: true, name: 'Other computer', connection: 'bolt', active: false },
    { paired: false, name: null, connection: null, active: false }
  ]
};
const device = (id, name, kind, percentage, extra = {}) => ({
  id, name, kind, connection: 'bolt', online: true, host: { current: 0, count: 3 },
  battery: { percentage, level: 'good', status: 'discharging' }, ...extra
});
let devices = [
  device('FAKE0001', 'MX Master 3', 'mouse', 78),
  device('FAKE0002', 'MX Mechanical', 'keyboard', 64, { keyboard })
];
const report = () => send({ type: 'devices', devices });

send({ type: 'hello', protocol: 1 });
send({ type: 'receivers', receivers: [{ id: 'fake-bolt', kind: 'bolt', accessible: true }] });
report();

createInterface({ input: process.stdin }).on('line', (line) => {
  let message;
  try {
    message = JSON.parse(line);
  } catch {
    return;
  }
  const { type, id } = message;
  // Said on stderr, which the app prints, so that what was asked can be seen.
  process.stderr.write(`fake: ${line}\n`);
  if (type === 'backlight') Object.assign(backlight, message.patch);
  if (type === 'keyboard-option') {
    for (const key of ['standardFKeys', 'osLayout']) if (typeof message[key] === 'boolean') keyboard[key] = message[key];
  }
  if (type === 'disabled-keys') keyboard.disabled = message.keys;
  if (type === 'remove') devices = devices.filter((d) => d.id !== message.unit);
  if (type === 'pair') send({ type: 'pairing', pairing: { state: 'timeout' } });
  if (type === 'pair-cancel') send({ type: 'pairing', pairing: { state: 'cancelled' } });
  if (typeof id === 'number') {
    send({ type, id, error: null, ...(type === 'switch-host' ? { moved: message.moves.map((m) => m.unit) } : {}) });
  }
  if (['backlight', 'keyboard-option', 'disabled-keys', 'remove', 'refresh', 'rescan'].includes(type)) report();
});
