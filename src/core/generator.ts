import { emptyCage } from './cages.ts';
import { cutCages, fillDigits, giveSign } from './maker.ts';
import type { Shares } from './maker.ts';
import { randomFrom } from './rng.ts';
import { digitsFor, hasOneSolution } from './small.ts';
import { rate } from './solver.ts';
import { SIGNS } from './types.ts';
import type { Cage, Level, Puzzle, PuzzleId, Size } from './types.ts';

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
  4: { 1: [5, 8], 2: [8, 10], 3: [10, 12], 4: [12, 14], 5: [11, 18], 6: [13, 99] },
  5: { 1: [8, 12], 2: [13, 16], 3: [16, 19], 4: [18, 22], 5: [20, 26], 6: [22, 99] },
  6: { 1: [12, 17], 2: [18, 23], 3: [23, 28], 4: [27, 33], 5: [31, 38], 6: [34, 99] },
  7: { 1: [17, 24], 2: [25, 32], 3: [32, 39], 4: [38, 45], 5: [43, 52], 6: [47, 99] },
};

/** On the first two belts no cage starts with more sets of digits than this. */
const MOST_SETS_FOR_BEGINNERS = 8;

/** So often the same cages get new signs before there are new cages. Signs take much less time. */
const SIGNINGS = 8;

/** Whether these cages are what the belt asks for. */
export function fits(size: Size, level: Level, cages: readonly Cage[]): boolean {
  if (!SIGNS.every((sign) => cages.some((cage) => cage.sign === sign))) return false;
  if (level <= 2 && cages.some((cage) => emptyCage(size, cage).sets > MOST_SETS_FOR_BEGINNERS)) return false;
  // The deductions would show it too, but this takes a hundredth of their time.
  if (size === 4 && !hasOneSolution(cages)) return false;
  const { solved, level: hardest, steps } = rate(size, cages, level);
  const [fewest, most] = STEPS[size][level];
  return solved && hardest === level && steps >= fewest && steps <= most;
}

/**
 * The puzzle with this number, the same on every device and for good. Boards are made one
 * after the other, all out of the one number, until there is one that the belt asks for: the
 * kind of deduction it cannot do without, and how many it takes. The kind is the same on
 * every size, the number of them grows with the board.
 */
export function puzzleFor({ size, level, number }: PuzzleId): Puzzle {
  const rnd = randomFrom(size, level, number);
  for (;;) {
    // 5×5 can be filled in 161,280 ways, so there chance is enough.
    const chance = size === 4 ? null : fillDigits(size, rnd);
    const cut = cutCages(size, SHARES[level], rnd);
    if (!cut) continue;
    const solution = chance ?? digitsFor(cut, number);
    for (let i = 0; solution && i < SIGNINGS; i++) {
      const cages = cut.map((cells) => giveSign(cells, solution, rnd));
      if (fits(size, level, cages)) return { size, solution, cages, level, number };
    }
  }
}
