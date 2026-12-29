import { useEffect } from 'react';
import { ConflictWarning } from './components/ConflictWarning';
import { ToastHost } from './components/Toast';
import { refreshApps } from './store/apps';
import { useRingShortcut } from './store/ringShortcut';
import { SectionScreen } from './screens/device/SectionScreen';
import { FlowScreen } from './screens/flow/FlowScreen';
import { HomeScreen } from './screens/home/HomeScreen';
import { useFlow } from './store/flow';
import { useNav } from './store/nav';

export function App() {
  useRingShortcut();
  useEffect(refreshApps, []);
  const home = useNav((s) => s.route.screen === 'home');
  // A pairing request can arrive while the user is elsewhere; it must not go unseen.
  const pairing = useFlow((s) => s.snapshot.pairing !== null && s.snapshot.pairing !== undefined);
  return (
    <>
      {pairing ? <FlowScreen /> : home ? <HomeScreen /> : <SectionScreen />}
      <ConflictWarning />
      <ToastHost />
    </>
  );
}
