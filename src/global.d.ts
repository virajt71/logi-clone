import type { FlowBridge } from '../shared/flow/bridge';
import type { RingBridge } from '../shared/ring/bridge';
import type { WindowBridge } from '../shared/window';
import type { AppsBridge } from '../shared/apps';

declare global {
  interface Window {
    flowBridge?: FlowBridge;
    ringBridge?: RingBridge;
    windowBridge?: WindowBridge;
    appsBridge?: AppsBridge;
  }
}
export {};
