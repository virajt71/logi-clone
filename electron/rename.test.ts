import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { carryOver } from './rename';

let appData: string;
beforeEach(() => { appData = fs.mkdtempSync(path.join(os.tmpdir(), 'tactile-rename-')); });
afterEach(() => fs.rmSync(appData, { recursive: true, force: true }));

const write = (file: string, text: string) => {
  fs.mkdirSync(path.dirname(path.join(appData, file)), { recursive: true });
  fs.writeFileSync(path.join(appData, file), text);
};
const read = (file: string) => fs.readFileSync(path.join(appData, file), 'utf8');

it('copies settings and pairings from the old folder and leaves it in place', () => {
  write('logi-options-recreation/device-settings.json', 'settings');
  write('logi-options-recreation/flow/identity.json', 'pairing');
  write('logi-options-recreation/Local Storage/leveldb/1.log', 'choices');
  write('logi-options-recreation/Cache/big', 'cache');
  write('logi-options-recreation/SingletonLock', 'lock');

  carryOver(appData, path.join(appData, 'tactile'));

  expect(read('tactile/device-settings.json')).toBe('settings');
  expect(read('tactile/flow/identity.json')).toBe('pairing');
  expect(read('tactile/Local Storage/leveldb/1.log')).toBe('choices');
  expect(fs.readdirSync(path.join(appData, 'tactile')).sort()).toEqual(['Local Storage', 'device-settings.json', 'flow']);
  expect(read('logi-options-recreation/device-settings.json')).toBe('settings');
});

it('finds the folder the installed Windows app used', () => {
  write('Logi Clone/device-settings.json', 'windows');
  carryOver(appData, path.join(appData, 'Tactile'));
  expect(read('Tactile/device-settings.json')).toBe('windows');
});

it('never writes over what the new folder already has', () => {
  write('logi-options-recreation/device-settings.json', 'old');
  write('tactile/device-settings.json', 'new');
  write('logi-options-recreation/flow/identity.json', 'old pairing');

  carryOver(appData, path.join(appData, 'tactile'));

  expect(read('tactile/device-settings.json')).toBe('new');
  expect(fs.existsSync(path.join(appData, 'tactile/flow'))).toBe(false);
});

it('does nothing on a first install', () => {
  carryOver(appData, path.join(appData, 'tactile'));
  expect(fs.existsSync(path.join(appData, 'tactile'))).toBe(false);
});
