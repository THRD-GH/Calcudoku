import assert from 'node:assert/strict';
import { test } from 'node:test';
import { fits, searchFor } from '../src/core/generator.ts';
import { POOL_SIZE, puzzleFor } from '../src/core/puzzles.ts';
import { TRIES } from '../src/core/tries.ts';
import { LEVELS, SIZES, displayPuzzleId, formatPuzzleId, parsePuzzleId } from '../src/core/types.ts';
import type { PuzzleId } from '../src/core/types.ts';
import { countSolutions } from './count.ts';

const every = (step: number): PuzzleId[] =>
  SIZES.flatMap((size) =>
    LEVELS.flatMap((level) =>
      Array.from({ length: Math.ceil(POOL_SIZE / step) }, (_, i): PuzzleId => ({ size, level, number: 1 + i * step })),
    ),
  );

test('every belt has as many puzzles as the numbers say', () => {
  for (const size of SIZES) {
    for (const level of LEVELS) assert.equal(TRIES[size][level].split(',').length, POOL_SIZE, `${size}-${level}`);
  }
});

test('a puzzle has one solution and is what its belt promises', () => {
  // A few of each. All of them are gone through by tools/verify.ts.
  for (const id of every(Math.ceil(POOL_SIZE / 6))) {
    const puzzle = puzzleFor(id);
    assert.equal(countSolutions(id.size, puzzle.cages), 1, formatPuzzleId(id));
    assert.ok(fits(id, puzzle), formatPuzzleId(id));
  }
});

test('a name always gives the same puzzle, and the table says where it is found', () => {
  for (const size of SIZES) {
    const id: PuzzleId = { size, level: 1, number: 7 };
    assert.deepEqual(puzzleFor(id), puzzleFor(id));
    assert.equal(parseInt(TRIES[size][1].split(',')[6], 36), searchFor(id));
  }
});

test('there is no puzzle beyond the last number', () => {
  assert.throws(() => puzzleFor({ size: 4, level: 1, number: POOL_SIZE + 1 }), /no puzzle/);
  assert.throws(() => puzzleFor({ size: 4, level: 1, number: 0 }), /no puzzle/);
});

test('a puzzle has one name for storage and one for the player', () => {
  for (const id of every(Math.ceil(POOL_SIZE / 2))) assert.deepEqual(parsePuzzleId(formatPuzzleId(id)), id);
  assert.equal(displayPuzzleId({ size: 6, level: 4, number: 104 }), 'KCD4-104');
  for (const raw of ['', '4-1', '3-1-1', '8-1-1', '4-7-1', '4-0-1', '4-1-x', 'kc-4-1-1']) assert.equal(parsePuzzleId(raw), null, raw);
});
