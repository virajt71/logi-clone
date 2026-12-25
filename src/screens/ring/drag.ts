export type Dragged = { action: string } | { slot: number };

const TYPE = 'application/x-ring';

export function startDrag(e: React.DragEvent, data: Dragged): void {
  e.dataTransfer.setData(TYPE, JSON.stringify(data));
  e.dataTransfer.effectAllowed = 'copyMove';
}

/** null for anything that did not start in the editor. */
export function dragged(e: React.DragEvent): Dragged | null {
  const raw = e.dataTransfer.getData(TYPE);
  return raw ? (JSON.parse(raw) as Dragged) : null;
}

export const isRingDrag = (e: React.DragEvent) => e.dataTransfer.types.includes(TYPE);
