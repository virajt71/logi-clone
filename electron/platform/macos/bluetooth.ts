/** Opens Bluetooth in System Settings. Pairing is left to it. */
export function openBluetooth(open: (url: string) => Promise<unknown>): Promise<string | null> {
  return open('x-apple.systempreferences:com.apple.BluetoothSettings').then(() => null, () => 'The Bluetooth settings could not be opened');
}
