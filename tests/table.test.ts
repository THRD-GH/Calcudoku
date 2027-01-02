/** Which sets of digits the table offers for a cage, and what a tap on one of them writes. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makesTarget, setOf } from '../src/core/cages.ts';
import { puzzleFor } from '../src/core/generator.ts';
import { bit, digitsOf, linesOf } from '../src/core/lines.ts';
import { openSets } from '../src/core/open-sets.ts';
import type { OpenSet } from '../src/core/open-sets.ts';
import { randomFrom } from '../src/core/rng.ts';
import { SIGNS, SIZES } from '../src/core/types.ts';
import type { Cage, Puzzle } from '../src/core/types.ts';
import { Game } from '../src/game/state.ts';
import { worth, written } from '../src/ui/hint-text.ts';

const sorted = (digits: Iterable<number>): number[] => [...digits].sort((a, b) => a - b);

/** The same as `openSets`, found by trying every digit in every cell. */
function tried({ size }: Puzzle, cage: Cage, values: number[], marks: number[]): OpenSet[] {
  const { peers } = linesOf(size);
  const digits = Array.from({ length: size }, (_, i) => i + 1);
  let ways: number[][] = [[]];
  for (const cell of cage.cells) {
    const fits = (digit: number): boolean => !peers[cell].some((peer) => values[peer] === digit) && (!marks[cell] || (marks[cell] & bit(digit)) > 0);
    const open = values[cell] ? [values[cell]] : digits.filter(fits);
    const clash = (way: number[], digit: number): boolean => way.some((other, k) => other === digit && peers[cell].includes(cage.cells[k]));
    ways = ways.flatMap((way) => open.filter((digit) => !clash(way, digit)).map((digit) => [...way, digit]));
  }
  const sets = new Map<number, number[][]>();
  for (const way of ways.filter((way) => makesTarget(cage, way))) sets.set(setOf(way), [...(sets.get(setOf(way)) ?? []), way]);
  return [...sets].map(([key, all]) => ({
    key,
    rest: sorted(all[0].filter((_, k) => !values[cage.cells[k]])),
    keep: cage.cells.map((_, k) => all.reduce((bits, way) => bits | bit(way[k]), 0)),
  }));
}

test('the table has every set of digits that still fits a cage, and no other', () => {
  const inOrder = (a: OpenSet, b: OpenSet): number => Number(a.rest.join('')) - Number(b.rest.join(''));
  const seen = { full: 0, none: 0, several: 0 };
  for (const size of SIZES) {
    for (const level of [1, 3, 6] as const) {
      const puzzle = puzzleFor({ size, level, number: 2 });
      const rnd = randomFrom(size, level);
      for (let board = 0; board < 12; board++) {
        // From an empty board to a full one, here and there with a wrong digit, and with marks on every other one.
        const values = puzzle.solution.map((digit) => (rnd() * 11 < board ? (rnd() < 0.1 ? 1 + Math.floor(rnd() * size) : digit) : 0));
        const marks = values.map((value) => (value || board % 2 === 0 || rnd() < 0.4 ? 0 : 1 + Math.floor(rnd() * (2 ** size - 1))));
        for (const cage of puzzle.cages) {
          const sets = openSets(puzzle, cage, values, marks);
          assert.deepEqual(sets, tried(puzzle, cage, values, marks).sort(inOrder), `${cage.target}${cage.sign} on ${size}×${size}`);
          if (cage.cells.every((cell) => values[cell])) seen.full++;
          else if (sets.length === 0) seen.none++;
          else if (sets.length > 1) seen.several++;
        }
      }
    }
  }
  assert.ok(Object.values(seen).every((times) => times > 50), JSON.stringify(seen));
});

test('the set that solves a cage is always among them while nothing on the board is wrong', () => {
  for (const size of SIZES) {
    const puzzle = puzzleFor({ size, level: 4, number: 7 });
    const rnd = randomFrom(size);
    for (let board = 0; board < 10; board++) {
      const values = puzzle.solution.map((digit) => (rnd() < board / 10 ? digit : 0));
      const marks = puzzle.solution.map((digit, cell) => (values[cell] || rnd() < 0.5 ? 0 : bit(digit) | Math.floor(rnd() * 2 ** size)));
      for (const cage of puzzle.cages) {
        const key = setOf(cage.cells.map((cell) => puzzle.solution[cell]));
        assert.ok(openSets(puzzle, cage, values, marks).some((set) => set.key === key));
      }
    }
  }
});

test('a set is pencilled into the empty cells of its cage, and that is one step to take back', () => {
  const id = { size: 7, level: 3, number: 21 } as const;
  const puzzle = puzzleFor(id);
  const cage = puzzle.cages.find(({ target, sign }) => target === 14 && sign === '+')!;
  const game = new Game(id, puzzle);
  const [first, ...others] = cage.cells;
  const digit = puzzle.solution[first];
  game.forceDigit(first, digit);
  game.tapDigit(others[0], 1);
  game.tapDigit(others[0], 7);
  game.tapDigit(48, 2);
  game.tapDigit(48, 3);
  const before = game.marks.slice();
  const [set] = openSets(puzzle, cage, game.values, game.marks);
  assert.ok(game.pencil(cage.cells, set.keep));
  assert.deepEqual([game.values[first], game.marks[first]], [digit, 0]);
  assert.deepEqual(sorted(new Set(others.flatMap((cell) => digitsOf(game.marks[cell])))), sorted(new Set(set.rest)));
  for (let cell = 0; cell < 49; cell++) if (!cage.cells.includes(cell)) assert.equal(game.marks[cell], before[cell]);
  assert.ok(!game.pencil(cage.cells, set.keep), 'a second time it changes nothing');
  assert.ok(game.undo());
  assert.deepEqual(game.marks, before);
});

test('what a full cage comes to is what its sign makes of it', () => {
  for (const sign of SIGNS) {
    for (const digits of [[2, 6], [3, 3], [7, 1], [1, 2, 2], [5, 6, 4, 7]]) {
      if (digits.length > 2 && sign !== '+' && sign !== '×') continue;
      const made = worth(sign, digits);
      assert.ok(makesTarget({ sign, target: made, cells: digits.map((_, i) => i) }, digits), `${written(sign, digits)} = ${made}`);
    }
  }
  assert.deepEqual([worth('+', [1, 5, 5]), worth('−', [2, 7]), worth('×', [7, 7, 6, 5]), worth('÷', [2, 6])], [11, 5, 1470, 3]);
});
