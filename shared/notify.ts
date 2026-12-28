export const NOTIFY_CHANNEL = 'notify:apply';

/** The words of each notice, in the window's language; `{name}` and `{charge}` are filled in by the main process. */
export interface NotifyText {
  lowBattery: string;
  capsOn: string; capsOff: string;
  numOn: string; numOff: string;
  scrollOn: string; scrollOff: string;
  micMuted: string; micOn: string;
}

export interface NotifyConfig {
  lowBattery: boolean;
  lockKeys: boolean;
  micMute: boolean;
  text: NotifyText;
}

export interface NotifyBridge {
  apply(config: NotifyConfig): Promise<void>;
}
