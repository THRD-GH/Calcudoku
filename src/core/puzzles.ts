import { boardFor } from './generator.ts';
import { POOL_SIZE, TRIES } from './tries.ts';
import type { Puzzle, PuzzleId } from './types.ts';

/** On every board and belt the numbers run from 1 to this. */
export { POOL_SIZE };

const tries = new Map<string, number[]>();

function tryOf({ size, level, number }: PuzzleId): number {
  const key = `${size}-${level}`;
  let list = tries.get(key);
  if (!list) {
    list = TRIES[size][level].split(',').map((entry) => parseInt(entry, 36));
    tries.set(key, list);
  }
  return list[number - 1];
}

/**
 * The puzzle with this name, the same on every device and for good. It is made
 * on the spot, in a millisecond or two, because the table says which seed it is.
 */
export function puzzleFor(id: PuzzleId): Puzzle {
  const attempt = tryOf(id);
  const board = attempt === undefined ? null : boardFor(id, attempt);
  if (!board) throw new Error(`there is no puzzle ${id.size}-${id.level}-${id.number}`);
  return { ...board, size: id.size, level: id.level, number: id.number };
}
