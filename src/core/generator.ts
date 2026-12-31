import { setOf, waysToFill } from './cages.ts';
import { makeBoard } from './maker.ts';
import type { Board, Shares } from './maker.ts';
import { rate } from './solver.ts';
import type { Rating } from './solver.ts';
import type { Level, PuzzleId, Size } from './types.ts';

/**
 * What a belt asks of a board: the kind of deduction it cannot do without, and
 * how many deductions it takes. The kind is the same on every size, the number
 * grows with the board.
 *
 * Boards are made from a seed and tried one after the other until one fits.
 * The rare ones take thousands of tries, so this is done once, by
 * tools/fill-tries.ts, and the game only looks up which try it was.
 */

/** Larger cages leave more open and have more to work out, so the higher belts get more of them. */
export const SHARES: Record<Level, Shares> = {
  1: [70, 27, 3],
  2: [55, 38, 7],
  3: [55, 38, 7],
  4: [45, 40, 15],
  5: [45, 40, 15],
  6: [35, 45, 20],
};

/**
 * The fewest and the most deductions of a belt. Boards of one kind spread
 * widely, and without this a blue belt could take less work than a yellow one.
 * The steps between the belts are those of the boards as they come.
 */
export const STEPS: Record<Size, Record<Level, readonly [fewest: number, most: number]>> = {
  4: { 1: [5, 8], 2: [8, 10], 3: [10, 12], 4: [12, 14], 5: [13, 16], 6: [14, 99] },
  5: { 1: [8, 12], 2: [13, 16], 3: [16, 19], 4: [18, 22], 5: [20, 26], 6: [22, 99] },
  6: { 1: [12, 17], 2: [18, 23], 3: [23, 28], 4: [27, 33], 5: [31, 38], 6: [34, 99] },
  7: { 1: [17, 24], 2: [25, 32], 3: [32, 39], 4: [38, 45], 5: [43, 52], 6: [47, 99] },
};

/** On the first two belts no cage starts with more sets of digits than this. */
const MOST_SETS_FOR_BEGINNERS = 8;

/** Mixed, so that neighbouring numbers do not start from neighbouring seeds. */
export function seedFor({ size, level, number }: PuzzleId): number {
  let h = Math.imul(size * 0x27d4eb2d + level * 0x9e3779b1 + number, 0x85ebca6b) >>> 0;
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

export const boardFor = (id: PuzzleId, attempt: number): Board | null =>
  makeBoard(id.size, SHARES[id.level], (seedFor(id) + attempt) >>> 0);

/** The rating of a board that is what its belt asks for, otherwise null. */
export function fits({ size, level }: PuzzleId, { cages }: Board): Rating | null {
  const rating = rate(size, cages, level);
  const [fewest, most] = STEPS[size][level];
  if (!rating.solved || rating.level !== level || rating.steps < fewest || rating.steps > most) return null;
  if (level <= 2) {
    for (const cage of cages) {
      if (new Set(waysToFill(size, cage).map(setOf)).size > MOST_SETS_FOR_BEGINNERS) return null;
    }
  }
  return rating;
}

/** Which try is the first that fits. */
export function searchFor(id: PuzzleId): number {
  for (let attempt = 0; ; attempt++) {
    const board = boardFor(id, attempt);
    if (board && fits(id, board)) return attempt;
  }
}
