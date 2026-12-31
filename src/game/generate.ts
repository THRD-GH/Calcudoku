/** Puzzles are made in a worker, so that the page does not stand still meanwhile. */
import { puzzleFor } from '../core/generator.ts';
import { formatPuzzleId } from '../core/types.ts';
import type { Puzzle, PuzzleId } from '../core/types.ts';
import { makingWith } from '../kit/making.ts';

/** What has been made since the game was opened. A game that is left unfinished keeps its own puzzle. */
const made = new Map<string, Puzzle>();

export const { getPuzzle, prepare, callOff } = makingWith<PuzzleId, Puzzle>({
  start: () => new Worker(new URL('../worker/generate.worker.ts', import.meta.url), { type: 'module' }),
  name: formatPuzzleId,
  find: (id) => made.get(formatPuzzleId(id)) ?? null,
  keep: (id, puzzle) => void made.set(formatPuzzleId(id), puzzle),
  make: puzzleFor,
});
