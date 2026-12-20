import type { FlowBridge } from '../shared/flow/bridge';

declare global {
  interface Window {
    flowBridge?: FlowBridge;
  }
}
export {};
