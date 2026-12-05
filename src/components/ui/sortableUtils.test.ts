import { describe, expect, it } from 'vitest';
import { moveItem } from './sortableUtils';

describe('moveItem', () => {
  it('mueve hacia abajo y hacia arriba sin mutar el original', () => {
    const list = ['a', 'b', 'c', 'd'];
    expect(moveItem(list, 0, 2)).toEqual(['b', 'c', 'a', 'd']);
    expect(moveItem(list, 3, 1)).toEqual(['a', 'd', 'b', 'c']);
    expect(list).toEqual(['a', 'b', 'c', 'd']);
  });
});
