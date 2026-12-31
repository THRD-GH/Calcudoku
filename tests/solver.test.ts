import assert from 'node:assert/strict';
import { test } from 'node:test';
import { emptyCage, makesTarget, setOf } from '../src/core/cages.ts';
import { puzzleFor } from '../src/core/generator.ts';
import { digitsOf, linesOf } from '../src/core/lines.ts';
import { cutCages, fillDigits, giveSign } from '../src/core/maker.ts';
import type { Shares } from '../src/core/maker.ts';
import { BELT_OF, TOOLS } from '../src/core/ladder.ts';
import { randomFrom } from '../src/core/rng.ts';
import { Solver, rate } from '../src/core/solver.ts';
import type { Tool } from '../src/core/solver.ts';
import type { Cage } from '../src/core/types.ts';
import { countSolutions } from './count.ts';

const cage = (sign: Cage['sign'], target: number, ...cells: number[]): Cage => ({ cells, sign, target });
const waysToFill = (size: number, c: Cage): readonly number[][] => emptyCage(size, c).ways;

/** Any board, whether or not it makes a puzzle. */
function anyBoard(size: number, shares: Shares, seed: number): { solution: number[]; cages: Cage[] } | null {
  const rnd = randomFrom(seed);
  const solution = fillDigits(size, rnd);
  const cut = cutCages(size, shares, rnd);
  return cut && { solution, cages: cut.map((cells) => giveSign(cells, solution, rnd)) };
}

test('a cage is filled in every way that makes its target, and in no other', () => {
  // Every way there is, by trying all digits in all cells.
  const all = (size: number, c: Cage): string[] => {
    const { row, col } = linesOf(size);
    const out: string[] = [];
    const go = (now: number[]): void => {
      if (now.length === c.cells.length) {
        const clash = c.cells.some((a, i) =>
          c.cells.some((b, j) => i < j && now[i] === now[j] && (row[a] === row[b] || col[a] === col[b])),
        );
        if (!clash && makesTarget(c, now)) out.push(now.join(''));
        return;
      }
      for (let d = 1; d <= size; d++) go([...now, d]);
    };
    go([]);
    return out.sort();
  };
  const cases: [number, Cage][] = [
    [4, cage('+', 3, 0, 1)],
    [4, cage('−', 1, 0, 4)],
    [4, cage('÷', 2, 2, 3)],
    [6, cage('×', 12, 0, 1, 6)],
    [6, cage('+', 12, 0, 1, 6, 7)],
    [7, cage('×', 84, 3, 4, 10, 17)],
    [5, cage('+', 7, 0, 5, 10)],
    [7, cage('−', 6, 0, 1)],
    [7, cage('÷', 5, 0, 1)],
  ];
  for (const [size, c] of cases) {
    assert.deepEqual(waysToFill(size, c).map((w) => w.join('')).sort(), all(size, c), `${c.target}${c.sign} on ${size}`);
  }
});

test('subtraction and division do not mind which cell is the larger', () => {
  assert.ok(makesTarget(cage('−', 2, 0, 1), [1, 3]));
  assert.ok(makesTarget(cage('−', 2, 0, 1), [3, 1]));
  assert.ok(makesTarget(cage('÷', 3, 0, 1), [1, 3]));
  assert.ok(makesTarget(cage('÷', 3, 0, 1), [6, 2]));
  assert.ok(!makesTarget(cage('÷', 3, 0, 1), [4, 1]));
});

test('a digit may come twice in a cage that turns a corner, but not in one row', () => {
  // 4+ in three cells is 1, 1, 2, and the two ones may not touch in a line.
  assert.deepEqual(waysToFill(4, cage('+', 4, 0, 1, 4)), [[2, 1, 1]]);
  assert.deepEqual(waysToFill(4, cage('+', 4, 0, 1, 2)), []);
});

test('sets of digits are told apart, whatever the order', () => {
  assert.equal(setOf([1, 2, 6]), setOf([6, 1, 2]));
  assert.notEqual(setOf([1, 2, 6]), setOf([3, 3, 3]));
  assert.notEqual(setOf([1, 1, 7]), setOf([1, 7, 7]));
});

test('no deduction strikes a digit of the solution, and a solved board has no second solution', () => {
  const seen = new Set<Tool>();
  let solved = 0;
  for (const size of [4, 5, 6, 7]) {
    for (let seed = 0; seed < 700; seed++) {
      const board = anyBoard(size, seed % 2 ? [55, 38, 7] : [35, 45, 20], seed);
      if (!board) continue;
      const solver = new Solver(size, board.cages);
      for (let step = solver.next(); step; step = solver.next()) {
        seen.add(step.tool);
        assert.ok(step.struck.length > 0, `${step.tool} struck nothing`);
        for (const [cell, digits] of step.struck) {
          assert.ok(!digitsOf(digits).includes(board.solution[cell]), `${step.tool} struck the ${board.solution[cell]} of cell ${cell}, ${size} seed ${seed}`);
        }
      }
      assert.ok(!solver.broken);
      if (!solver.solved) continue;
      solved++;
      assert.deepEqual(solver.marks.map((mask) => digitsOf(mask)[0]), board.solution);
      assert.equal(countSolutions(size, board.cages), 1, `${size} seed ${seed}`);
    }
  }
  assert.ok(solved > 100, `only ${solved} boards were solved`);
  assert.deepEqual(TOOLS.filter((tool) => !seen.has(tool)), [], 'a deduction that never came up');
});

test('the belt is that of the hardest deduction a board cannot do without', () => {
  let compared = 0;
  for (const size of [4, 5, 6, 7]) {
    for (let seed = 1000; seed < 1120; seed++) {
      const board = anyBoard(size, [55, 38, 7], seed);
      if (!board) continue;
      const rating = rate(size, board.cages);
      if (!rating.solved) continue;
      compared++;
      assert.equal(rating.level, Math.max(...[...rating.used.keys()].map((tool) => BELT_OF[tool])));
      if (rating.level > 1) assert.ok(!rate(size, board.cages, (rating.level - 1) as 1).solved);
      assert.ok(rate(size, board.cages, rating.level).solved);
    }
  }
  assert.ok(compared > 40);
});

test('a wrong digit on the board is noticed, not worked with', () => {
  const board = puzzleFor({ size: 5, level: 1, number: 1 });
  const wrong = board.solution[0] === 1 ? 2 : 1;
  const marks = board.solution.map((digit, cell) => (cell === 0 ? 1 << (wrong - 1) : 1 << (digit - 1)));
  const solver = new Solver(5, board.cages, marks);
  solver.next();
  assert.ok(solver.broken);
});
