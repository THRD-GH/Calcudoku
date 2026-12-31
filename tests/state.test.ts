/** What a tap, a hold and the tools do to a board, and what Marks fills in. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { bit, digitsOf, linesOf } from '../src/core/lines.ts';
import { possible } from '../src/core/possible.ts';
import { puzzleFor } from '../src/core/puzzles.ts';
import { LEVELS, SIZES } from '../src/core/types.ts';
import { Game } from '../src/game/state.ts';
import { tapsToTakeBack } from '../src/ui/double-tap.ts';

const start = (): Game => {
  const id = { size: 5, level: 3, number: 1 } as const;
  return new Game(id, puzzleFor(id));
};

test('one digit in a cell is its answer, two or more are marks', () => {
  const game = start();
  game.tapDigit(7, 2);
  assert.deepEqual([game.values[7], game.marks[7]], [2, 0]);
  game.tapDigit(7, 4);
  assert.deepEqual([game.values[7], digitsOf(game.marks[7])], [0, [2, 4]]);
  game.tapDigit(7, 1);
  assert.deepEqual(digitsOf(game.marks[7]), [1, 2, 4]);
  game.tapDigit(7, 1);
  game.tapDigit(7, 2);
  assert.deepEqual([game.values[7], game.marks[7]], [4, 0]);
  game.tapDigit(7, 4);
  assert.deepEqual([game.values[7], game.marks[7]], [0, 0]);
});

test('a held digit is the answer, and leaves the marks of its row and column', () => {
  const game = start();
  for (let cell = 0; cell < 25; cell++) for (const digit of [1, 2, 3]) game.tapDigit(cell, digit);
  game.forceDigit(6, 2);
  assert.equal(game.values[6], 2);
  assert.equal(game.marks[6], 0);
  const { peers } = linesOf(5);
  for (let cell = 0; cell < 25; cell++) {
    if (cell !== 6) assert.deepEqual(digitsOf(game.marks[cell]), peers[6].includes(cell) ? [1, 3] : [1, 2, 3], `cell ${cell}`);
  }
});

test('undo leads back step by step, redo forward again, and a new entry ends that', () => {
  const game = start();
  const seen = [JSON.stringify([game.values, game.marks])];
  const look = (): string => JSON.stringify([game.values, game.marks]);
  const steps = [() => game.tapDigit(0, 1), () => game.tapDigit(0, 3), () => game.forceDigit(1, 3), () => game.erase(0), () => game.tapDigit(9, 5)];
  for (const step of steps) {
    step();
    seen.push(look());
  }
  for (let i = steps.length - 1; i >= 0; i--) {
    assert.ok(game.undo());
    assert.equal(look(), seen[i]);
  }
  assert.ok(!game.undo() && !game.canUndo);
  for (let i = 1; i <= 3; i++) {
    assert.ok(game.redo());
    assert.equal(look(), seen[i]);
  }
  game.tapDigit(20, 1);
  assert.ok(!game.canRedo && !game.redo());
  game.undo();
  assert.equal(look(), seen[3]);
});

test('Marks fills in what is possible, and brings nothing back that was crossed out', () => {
  const game = start();
  const { solution } = game.puzzle;
  assert.ok(game.fillMarks(possible(game.puzzle, game.values)));
  const before = game.marks.slice();
  const cell = before.findIndex((marks) => digitsOf(marks).length > 2);
  const out = digitsOf(before[cell]).find((digit) => digit !== solution[cell])!;
  game.tapDigit(cell, out);
  assert.ok(!game.fillMarks(possible(game.puzzle, game.values)));
  assert.equal(game.marks[cell], before[cell] & ~bit(out));
});

test('Marks never leaves out a digit of the solution', () => {
  for (const size of SIZES) {
    for (const level of LEVELS) {
      for (const number of [1, 30, 60]) {
        const puzzle = puzzleFor({ size, level, number });
        // From the empty board to the full one, a few cells at a time.
        for (let filled = 0; filled <= size * size; filled += 3) {
          const values = puzzle.solution.map((digit, cell) => ((cell * 7) % (size * size) < filled ? digit : 0));
          const open = possible(puzzle, values);
          assert.ok(
            puzzle.solution.every((digit, cell) => open[cell] & bit(digit)),
            `${size}-${level}-${number} with ${filled}`,
          );
        }
      }
    }
  }
});

test('a double tap takes back its own two taps, and no others', () => {
  const tap = (digit: number, cell: number, at: number) => ({ digit, cell, at });
  assert.equal(tapsToTakeBack([tap(3, 1, 0), tap(3, 1, 200)], 3, 1, 220), 2);
  assert.equal(tapsToTakeBack([tap(3, 0, 0), tap(3, 1, 200)], 3, 1, 220), 0);
  assert.equal(tapsToTakeBack([tap(2, 1, 0), tap(3, 1, 200)], 3, 1, 220), 0);
  assert.equal(tapsToTakeBack([tap(3, 1, 200)], 3, 1, 220), 0);
  assert.equal(tapsToTakeBack([tap(3, 1, 0), tap(3, 1, 3000)], 3, 1, 3020), 0);
});

test('Check finds the wrong digits, and Restart leaves nothing behind', () => {
  const game = start();
  const { solution } = game.puzzle;
  game.forceDigit(0, solution[0]);
  game.forceDigit(1, (solution[1] % 5) + 1);
  assert.deepEqual(game.wrongCells(), [1]);
  assert.equal(game.emptyCells().length, 23);
  game.restart();
  assert.ok(game.untouched && !game.canUndo && !game.canRedo);
  solution.forEach((digit, cell) => game.forceDigit(cell, digit));
  assert.ok(game.solved);
});
