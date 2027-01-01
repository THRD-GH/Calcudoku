import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { test } from 'node:test';
import { fits, puzzleFor } from '../src/core/generator.ts';
import { linesOf } from '../src/core/lines.ts';
import { cutCages, giveSign } from '../src/core/maker.ts';
import { randomFrom } from '../src/core/rng.ts';
import { digitsFor, everyFill, hasOneSolution } from '../src/core/small.ts';
import { LEVELS, MOST_PUZZLES, SIZES, displayPuzzleId, formatPuzzleId, parsePuzzleId } from '../src/core/types.ts';
import type { Puzzle, PuzzleId } from '../src/core/types.ts';
import { countSolutions } from './count.ts';

const ofEach = (...numbers: number[]): PuzzleId[] =>
  SIZES.flatMap((size) => LEVELS.flatMap((level) => numbers.map((number): PuzzleId => ({ size, level, number: Math.min(number, MOST_PUZZLES[size]) }))));

/** The first and the last puzzle of each belt. tools/verify.ts goes through as many as it is told to. */
const puzzles = ofEach(1, 5000).map((id): [string, Puzzle] => [formatPuzzleId(id), puzzleFor(id)]);

test('a puzzle has one solution and is what its belt promises', () => {
  for (const [name, { size, level, cages }] of puzzles) {
    assert.equal(countSolutions(size, cages), 1, name);
    assert.ok(fits(size, level, cages), name);
  }
});

test('no puzzle can come twice on 4×4', () => {
  const text = (digits: readonly number[] | null): string => (digits ?? []).join('');
  assert.equal(new Set(everyFill().map(text)).size, MOST_PUZZLES[4]);
  for (const fill of everyFill()) for (const line of linesOf(4).lines) assert.equal(new Set(line.map((cell) => fill[cell])).size, 4);

  const quarter = (cell: number): number => (cell % 4) * 4 + 3 - Math.floor(cell / 4);
  const mirror = (cell: number): number => cell - (cell % 4) + 3 - (cell % 4);
  const random = randomFrom(4);
  let alike = 0;
  for (let round = 0; round < 60; round++) {
    const cut = cutCages(4, [45, 40, 15], random);
    if (!cut) continue;
    // With the same cages every number has other digits.
    const all = Array.from({ length: MOST_PUZZLES[4] }, (_, i) => text(digitsFor(cut, i + 1)));
    if (all[0] === '') {
      alike++;
      continue;
    }
    assert.equal(new Set(all).size, MOST_PUZZLES[4]);
    // And when the cages are turned or mirrored, the digits go with them.
    let digits = digitsFor(cut, 1 + round)!;
    let turned = cut;
    for (let way = 1; way < 8; way++) {
      const move = way === 4 ? mirror : quarter;
      const next = new Array<number>(16).fill(0);
      digits.forEach((digit, cell) => (next[move(cell)] = digit));
      digits = next;
      turned = turned.map((cells) => cells.map(move));
      assert.equal(text(digitsFor(turned, 1 + round)), text(digits));
    }
  }
  assert.ok(alike < 10, `${alike} of the cages look the same when they are turned`);
});

test('the quick look at a 4×4 board finds the same as counting its solutions', () => {
  const random = randomFrom(44);
  const found = [0, 0];
  for (let round = 0; round < 400; round++) {
    const cut = cutCages(4, [55, 38, 7], random);
    if (!cut) continue;
    const digits = everyFill()[Math.floor(random() * 576)];
    const cages = cut.map((cells) => giveSign(cells, digits, random));
    const one = countSolutions(4, cages) === 1;
    assert.equal(hasOneSolution(cages), one, JSON.stringify(cages));
    found[one ? 1 : 0]++;
  }
  assert.ok(Math.min(...found) > 50, `${found[0]} with more than one solution, ${found[1]} with one`);
});

test('a number is the same puzzle on every device, and stays that puzzle', () => {
  // People have these puzzles half done, and times for the ones they have solved. If this
  // fails, the generator no longer makes the same ones, and it is the generator that is wrong.
  const all = createHash('sha256').update(JSON.stringify(puzzles)).digest('hex').slice(0, 16);
  assert.equal(all, 'a0abc070351fd0af');
});

test('a puzzle has one name for storage and one for the player', () => {
  for (const id of ofEach(1, 61, 5000)) assert.deepEqual(parsePuzzleId(formatPuzzleId(id)), id);
  assert.equal(displayPuzzleId({ size: 6, level: 4, number: 104 }), 'KCD4-104');
  for (const raw of ['', '4-1', '3-1-1', '8-1-1', '4-7-1', '4-0-1', '4-1-x', '4-1-0', '4-1-577', 'kc-4-1-1']) assert.equal(parsePuzzleId(raw), null, raw);
});
