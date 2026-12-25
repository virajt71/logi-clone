import type { FlowBridge } from '../shared/flow/bridge';
import type { RingBridge } from '../shared/ring/bridge';

declare global {
  interface Window {
    flowBridge?: FlowBridge;
    ringBridge?: RingBridge;
  }
}
export {};
