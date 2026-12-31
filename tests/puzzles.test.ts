import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { fits, puzzleFor } from '../src/core/generator.ts';
import { LEVELS, SIZES, displayPuzzleId, formatPuzzleId, parsePuzzleId } from '../src/core/types.ts';
import type { Puzzle, PuzzleId } from '../src/core/types.ts';
import { countSolutions } from './count.ts';

const ofEach = (...numbers: number[]): PuzzleId[] =>
  SIZES.flatMap((size) => LEVELS.flatMap((level) => numbers.map((number): PuzzleId => ({ size, level, number }))));

/** The first and the last puzzle of each belt. tools/verify.ts goes through as many as it is told to. */
const puzzles = ofEach(1, 5000).map((id): [string, Puzzle] => [formatPuzzleId(id), puzzleFor(id)]);

test('a puzzle has one solution and is what its belt promises', () => {
  for (const [name, { size, level, cages }] of puzzles) {
    assert.equal(countSolutions(size, cages), 1, name);
    assert.ok(fits(size, level, cages), name);
  }
});

test('a number is the same puzzle on every device, and stays that puzzle', () => {
  // People will have saved these puzzles. If this fails, the generator no longer makes the
  // same ones, and before the game is out that is all right: put the new value here then.
  const all = createHash('sha256').update(JSON.stringify(puzzles)).digest('hex').slice(0, 16);
  assert.equal(all, 'a4dfea87f728965f');
});

test('a puzzle has one name for storage and one for the player', () => {
  for (const id of ofEach(1, 61, 5000)) assert.deepEqual(parsePuzzleId(formatPuzzleId(id)), id);
  assert.equal(displayPuzzleId({ size: 6, level: 4, number: 104 }), 'KCD4-104');
  for (const raw of ['', '4-1', '3-1-1', '8-1-1', '4-7-1', '4-0-1', '4-1-x', 'kc-4-1-1']) assert.equal(parsePuzzleId(raw), null, raw);
});
