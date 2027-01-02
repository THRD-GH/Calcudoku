import { emptyCage, leaves, setOf } from './cages.ts';
import { unused } from './possible.ts';
import type { Cage, Puzzle } from './types.ts';

/** A set of digits that a cage can still have. */
export interface OpenSet {
  /** The same for the same digits. */
  key: number;
  /** What is left to put into its empty cells, smallest first. A digit can come twice. */
  rest: number[];
  /** Which of these digits can go into each cell of the cage, as bits. */
  keep: readonly number[];
}

/**
 * The sets of digits that still fit a cage, with what is written in it and in its rows and
 * columns. Marks count as well: they are the player's own word on a cell, and a set that
 * needs another digit there is out.
 */
export function openSets({ size }: Puzzle, cage: Cage, values: readonly number[], marks: readonly number[]): OpenSet[] {
  const { cells } = cage;
  const open = unused(size, values);
  const now = cells.map((cell) => (values[cell] || !marks[cell] ? open[cell] : open[cell] & marks[cell]));
  const sets = new Map<number, number[][]>();
  for (const way of leaves(emptyCage(size, cage).ways, now).ways) {
    const key = setOf(way);
    sets.set(key, [...(sets.get(key) ?? []), way]);
  }
  const order = ({ rest }: OpenSet): number => Number(rest.join(''));
  return [...sets]
    .map(([key, ways]) => ({
      key,
      rest: ways[0].filter((_, k) => !values[cells[k]]).sort((a, b) => a - b),
      keep: leaves(ways, now).keep,
    }))
    .sort((a, b) => order(a) - order(b));
}
