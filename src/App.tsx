import { useEffect, useRef } from 'react';
import { ConflictWarning } from './components/ConflictWarning';
import { ToastHost } from './components/Toast';
import { Tour } from './components/Tour';
import { refreshApps } from './store/apps';
import { useRingFollow, useRingShortcut } from './store/ringShortcut';
import { SectionScreen } from './screens/device/SectionScreen';
import { FlowScreen } from './screens/flow/FlowScreen';
import { HomeScreen } from './screens/home/HomeScreen';
import { useFlow } from './store/flow';
import { useNav } from './store/nav';
import { offerTour, useTour } from './store/tour';

export function App() {
  useRingShortcut();
  useRingFollow();
  useEffect(refreshApps, []);
  const home = useNav((s) => s.route.screen === 'home');
  // A pairing request can arrive while the user is elsewhere; it must not go unseen.
  const pairing = useFlow((s) => s.snapshot.pairing !== null && s.snapshot.pairing !== undefined);
  // The first start shows the tour; a pairing request is answered before it goes on.
  useEffect(offerTour, []);
  const touring = useTour((s) => s.step !== null) && !pairing;
  const screens = useRef<HTMLDivElement>(null);
  useEffect(() => { screens.current!.inert = touring; }, [touring]);
  return (
    <>
      <div ref={screens} className="screens">
        {pairing ? <FlowScreen /> : home ? <HomeScreen /> : <SectionScreen />}
      </div>
      {touring && <Tour />}
      <ConflictWarning />
      <ToastHost />
    </>
  );
}
