import type { DeviceBridge } from '../shared/devices';
import type { FlowBridge } from '../shared/flow/bridge';
import type { RingBridge } from '../shared/ring/bridge';
import type { WindowBridge } from '../shared/window';
import type { AppsBridge } from '../shared/apps';

declare global {
  interface Window {
    deviceBridge?: DeviceBridge;
    notifyBridge?: import('../shared/notify').NotifyBridge;
    shareBridge?: import('../shared/share/bridge').ShareBridge;
    spotlightBridge?: import('../shared/spotlight').SpotlightBridge;
    flowBridge?: FlowBridge;
    ringBridge?: RingBridge;
    windowBridge?: WindowBridge;
    appsBridge?: AppsBridge;
    healthBridge?: import('../shared/health').HealthBridge;
  }
}
export {};
