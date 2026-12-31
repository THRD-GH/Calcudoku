import { emptyCage, leaves } from './cages.ts';
import { allDigits, bit, linesOf } from './lines.ts';
import type { Puzzle } from './types.ts';

/** The digits that are not in the row or column of each cell yet, as bits. A cell with a digit has only that one. */
export function unused(size: number, values: readonly number[]): number[] {
  const { peers } = linesOf(size);
  return values.map((value, cell) =>
    value ? bit(value) : peers[cell].reduce((left, peer) => (values[peer] ? left & ~bit(values[peer]) : left), allDigits(size)),
  );
}

/**
 * What can still go into each cell: the digits that are not in its row or column yet, and
 * that its cage can use together with those already in it. No more is worked out than that.
 *
 * With a mistake on the board a cage may have no way left. Its cells then get what
 * their rows and columns allow.
 */
export function possible({ size, cages }: Puzzle, values: readonly number[]): number[] {
  const open = unused(size, values);
  const out = open.slice();
  for (const cage of cages) {
    const { keep, sets } = leaves(emptyCage(size, cage).ways, cage.cells.map((cell) => open[cell]));
    if (sets > 0) cage.cells.forEach((cell, k) => (out[cell] = keep[k]));
  }
  return out;
}
