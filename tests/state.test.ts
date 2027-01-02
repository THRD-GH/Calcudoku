/** What a tap, a hold and the tools do to a board, and what Marks fills in. */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { puzzleFor } from '../src/core/generator.ts';
import { bit, digitsOf, linesOf } from '../src/core/lines.ts';
import { possible } from '../src/core/possible.ts';
import { randomFrom } from '../src/core/rng.ts';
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

test('if the player wants it, a single digit in an empty cell stays a mark, and the last of several is the answer all the same', () => {
  const game = start();
  const tap = (...digits: number[]): [number, number[]] => {
    for (const digit of digits) game.tapDigit(7, digit, true);
    return [game.values[7], digitsOf(game.marks[7])];
  };
  assert.deepEqual(tap(2), [0, [2]]);
  assert.deepEqual(tap(2), [0, []]);
  assert.deepEqual(tap(2, 4), [0, [2, 4]]);
  assert.deepEqual(tap(2), [4, []]);
  assert.deepEqual(tap(1), [0, [1, 4]]);
  game.forceDigit(7, 3);
  assert.deepEqual(tap(3), [0, []]);
});

test('if the player wants it, a held digit leaves all marks as they are', () => {
  const game = start();
  for (let cell = 0; cell < 25; cell++) for (const digit of [1, 2, 3]) game.tapDigit(cell, digit);
  const before = game.marks.slice();
  game.forceDigit(6, 2, false);
  assert.deepEqual([game.values[6], game.marks], [2, before.map((marks, cell) => (cell === 6 ? 0 : marks))]);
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
      const puzzle = puzzleFor({ size, level, number: 1 });
      // From the empty board to the full one, each time in another order.
      for (let filled = 0; filled <= size * size; filled++) {
        const values = puzzle.solution.map((digit, cell) => ((cell * 11 + filled * 5) % (size * size) < filled ? digit : 0));
        const open = possible(puzzle, values);
        assert.ok(puzzle.solution.every((digit, cell) => open[cell] & bit(digit)), `${size}-${level}-1 with ${filled}`);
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
  game.checks = 2;
  game.restart();
  assert.ok(game.untouched && !game.canUndo && !game.canRedo && game.checks === 0);
  solution.forEach((digit, cell) => game.forceDigit(cell, digit));
  assert.ok(game.solved);
});

test('what breaks a rule is found, and nothing else', () => {
  /** The same by another way: every two cells of a line, and every full cage worked out by itself. */
  const broken = ({ values, puzzle: { size, cages } }: Game): number[] => {
    const makes = { '+': (d: number[]) => d.reduce((a, b) => a + b), '×': (d: number[]) => d.reduce((a, b) => a * b), '−': ([a, b]: number[]) => Math.abs(a - b), '÷': ([a, b]: number[]) => Math.max(a / b, b / a) };
    const found = new Set<number>();
    for (let a = 0; a < size * size; a++) {
      for (let b = 0; b < a; b++) {
        const inLine = Math.floor(a / size) === Math.floor(b / size) || a % size === b % size;
        if (inLine && values[a] && values[a] === values[b]) found.add(a).add(b);
      }
    }
    for (const { cells, sign, target } of cages) {
      const digits = cells.map((cell) => values[cell]);
      if (!digits.includes(0) && makes[sign](digits) !== target) cells.forEach((cell) => found.add(cell));
    }
    return [...found].sort((a, b) => a - b);
  };

  let [clashes, missed] = [0, 0];
  for (const size of SIZES) {
    const id = { size, level: 4, number: 3 } as const;
    const puzzle = puzzleFor(id);
    const random = randomFrom(size, 7, 1);
    for (let round = 0; round < 60; round++) {
      const game = new Game(id, puzzle);
      // From almost empty to full, and from almost right to all over the place.
      puzzle.solution.forEach((digit, cell) => {
        if (random() * 60 < round) game.forceDigit(cell, random() < 0.8 ? digit : 1 + Math.floor(random() * size));
      });
      assert.deepEqual(game.clashes(), broken(game), `${size}×${size}, round ${round}: ${game.values}`);
      clashes += game.clashes().length;
      missed += game.missedCages().length;
      // A digit that is wrong and breaks no rule is not given away.
      assert.ok(game.clashes().length === 0 || game.wrongCells().length > 0);
    }
    const game = new Game(id, puzzle);
    puzzle.solution.forEach((digit, cell) => game.forceDigit(cell, digit));
    assert.deepEqual([game.clashes(), game.missedCages()], [[], []]);
  }
  assert.ok(clashes > 500 && missed > 50, `${clashes} digits, ${missed} cages`);
});

test('a wrong digit that breaks no rule shows only with Check', () => {
  const game = start();
  game.forceDigit(0, (game.puzzle.solution[0] % 5) + 1);
  assert.deepEqual([game.clashes(), game.missedCages(), game.wrongCells()], [[], [], [0]]);
});

test('a game that was played on somewhere else goes on from there', () => {
  const here = start();
  here.tapDigit(0, 1);
  const there = new Game(here.id, here.puzzle, here.toSave(1));
  assert.deepEqual([there.values, there.savedAt], [here.values, 1]);

  // Only the time has changed there, so the digit can still be taken back.
  here.goOnFrom({ ...there.toSave(2), elapsedMs: 70_000 });
  assert.deepEqual([here.time, here.savedAt, here.canUndo], [70_000, 2, true]);

  there.tapDigit(0, 3);
  there.tapDigit(6, 2);
  there.checks = 1;
  here.flagged = new Set([0]);
  here.goOnFrom(there.toSave(3));
  assert.deepEqual([here.values, here.marks, here.checks, here.savedAt], [there.values, there.marks, 1, 3]);
  assert.deepEqual([here.canUndo, here.canRedo, here.flagged.size], [false, false, 0]);
  // What is done here from now on is not done there.
  here.tapDigit(9, 4);
  assert.equal(there.values[9], 0);
});

test('a clock that is running goes on from the time it was given', (t) => {
  t.mock.timers.enable({ apis: ['Date'], now: 1_000_000 });
  const game = start();
  game.start();
  t.mock.timers.tick(5000);
  assert.equal(game.time, 5000);
  game.goOnFrom({ ...game.toSave(), elapsedMs: 60_000 });
  t.mock.timers.tick(2000);
  assert.equal(game.time, 62_000);
});

test('hints and checks are counted from one visit to the next', () => {
  const game = start();
  game.hints++;
  game.checks += 2;
  // Undo takes back what a hint filled in, and not that it was asked for.
  game.forceDigit(0, game.puzzle.solution[0]);
  game.undo();
  const again = new Game(game.id, game.puzzle, JSON.parse(JSON.stringify(game.toSave())));
  assert.deepEqual([again.hints, again.checks], [1, 2]);
  const { hints, checks, ...older } = game.toSave();
  const old = new Game(game.id, game.puzzle, older);
  assert.deepEqual([old.hints, old.checks], [0, 0]);
});
