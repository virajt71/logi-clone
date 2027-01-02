import { describe, expect, it } from 'vitest';
import { centredOn } from '../../ring/place';

describe('where the ring opens', () => {
  const area = { x: 0, y: 25, width: 1440, height: 875 };
  it('is centred on the pointer', () => expect(centredOn({ x: 700, y: 400 }, area, 300, 300)).toEqual({ x: 550, y: 250 }));
  it('stays on the screen', () => expect(centredOn({ x: 1439, y: 0 }, area, 300, 300)).toEqual({ x: 1140, y: 25 }));
});
