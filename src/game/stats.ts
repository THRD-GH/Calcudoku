/** How the solving has gone: every puzzle that has been solved, and what any number of them come to. */
import { parsePuzzleId } from '../core/types.ts';
import type { PuzzleId } from '../core/types.ts';
import { loadHistory } from './storage.ts';
import type { PuzzleRecord } from './storage.ts';

export interface Solved extends PuzzleRecord {
  id: PuzzleId;
}

/** All of them, the latest first. */
export function solvedPuzzles(): Solved[] {
  const all = Object.entries(loadHistory()).map(([name, record]) => ({ ...record, id: parsePuzzleId(name) }));
  return all.filter((puzzle): puzzle is Solved => puzzle.id !== null).sort((a, b) => b.bestAt - a.bestAt);
}

/** What some of them come to. There has to be at least one. */
export function statsOf(puzzles: Solved[]): { best: Solved; averageMs: number; hints: number; checks: number } {
  const sum = (count: (puzzle: Solved) => number): number => puzzles.reduce((all, puzzle) => all + count(puzzle), 0);
  return {
    best: puzzles.reduce((a, b) => (b.bestMs < a.bestMs ? b : a)),
    averageMs: sum(({ bestMs }) => bestMs) / puzzles.length,
    hints: sum(({ allHints }) => allHints),
    checks: sum(({ allChecks }) => allChecks),
  };
}
