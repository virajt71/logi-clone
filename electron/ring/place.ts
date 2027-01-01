interface Rect { x: number; y: number; width: number; height: number }

/** A window of this size centred on the pointer, kept within the screen's work area. */
export function centredOn(cursor: { x: number; y: number }, area: Rect, width: number, height: number): { x: number; y: number } {
  const clamp = (v: number, min: number, max: number) => Math.round(Math.min(Math.max(v, min), max));
  return {
    x: clamp(cursor.x - width / 2, area.x, area.x + area.width - width),
    y: clamp(cursor.y - height / 2, area.y, area.y + area.height - height)
  };
}
