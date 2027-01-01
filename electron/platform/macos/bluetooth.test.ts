import { describe, expect, it } from 'vitest';
import { openBluetooth } from './bluetooth';

describe('Bluetooth on macOS', () => {
  it('opens its page of System Settings', async () => {
    const opened: string[] = [];
    expect(await openBluetooth(async (url) => { opened.push(url); })).toBeNull();
    expect(opened).toEqual(['x-apple.systempreferences:com.apple.BluetoothSettings']);
  });

  it('says so where it could not', async () => {
    expect(await openBluetooth(() => Promise.reject(new Error('no')))).toBe('The Bluetooth settings could not be opened');
  });
});
