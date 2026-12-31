import { waysToFill } from './cages.ts';
import { allDigits, bit, linesOf } from './lines.ts';
import type { Puzzle } from './types.ts';

/**
 * What can still go into each cell, as bits: the digits that are not in its row or
 * column yet, and that its cage can use together with those already in it. No more is
 * worked out than that. A cell with a digit has only that one.
 *
 * With a mistake on the board a cage may have no way left. Its cells then get what
 * their rows and columns allow.
 */
export function possible({ size, cages }: Puzzle, values: readonly number[]): number[] {
  const { peers } = linesOf(size);
  const open = values.map((value, cell) =>
    value ? bit(value) : peers[cell].reduce((left, peer) => (values[peer] ? left & ~bit(values[peer]) : left), allDigits(size)),
  );
  const out = open.slice();
  for (const cage of cages) {
    const ways = waysToFill(size, cage).filter((way) => way.every((digit, k) => open[cage.cells[k]] & bit(digit)));
    if (ways.length === 0) continue;
    cage.cells.forEach((cell, k) => (out[cell] = ways.reduce((all, way) => all | bit(way[k]), 0)));
  }
  return out;
}
