import { useEffect } from 'react';
import { create } from 'zustand';
import type { ShortcutStatus } from '../../shared/ring/bridge';
import { useRing } from './ring';
import { isWindows } from '../platform';

export const useShortcutStatus = create<{ status: ShortcutStatus }>()(() => ({ status: 'none' }));

export const STATUS_TEXT: Record<ShortcutStatus, string> = {
  active: 'Active while Tactile is running.',
  none: 'No shortcut set.',
  taken: 'Another shortcut already uses these keys. Choose different ones.',
  invalid: 'These keys cannot be used. Use letters, digits, F1-F12 or the navigation keys.',
  unsupported: isWindows ? 'The system-wide shortcut could not be set.' : 'The system-wide shortcut works on KDE Plasma only.'
};

/** Hands the saved shortcut to the desktop, at start and whenever it or the ring size changes. */
export function useRingShortcut(): void {
  const shortcut = useRing((s) => s.shortcut);
  const size = useRing((s) => s.size);
  useEffect(() => {
    void window.ringBridge?.setShortcut(shortcut, size)
      .then((status) => useShortcutStatus.setState({ status }))
      .catch(() => useShortcutStatus.setState({ status: 'unsupported' }));
  }, [shortcut, size]);
}

/** Tells the app which applications have a ring of their own, so that it watches for them. */
export function useRingFollow(): void {
  // As one string, so that an edit to a ring's slots does not send it again.
  const apps = useRing((s) => JSON.stringify(s.adaptToApp ? [...new Set(s.profiles.flatMap((p) => (p.app ? [p.app] : [])))] : []));
  useEffect(() => void window.ringBridge?.follow(JSON.parse(apps) as string[]), [apps]);
}
