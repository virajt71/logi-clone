/** Things that have failed for good and that the person should know of, until they are put right. */
export interface Problem {
  id: string;
  area: 'devices' | 'input' | 'flow' | 'share' | 'desktop' | 'settings';
  message: string;
}

export const HEALTH_CHANNELS = { list: 'health:list', changed: 'health:changed' } as const;

export interface HealthBridge {
  list(): Promise<Problem[]>;
  onChange(listener: (problems: Problem[]) => void): () => void;
}
