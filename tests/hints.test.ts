import assert from 'node:assert/strict';
import { test } from 'node:test';
import { geometryOf, hintTools } from '../src/core/hints.ts';
import { BELT_OF } from '../src/core/ladder.ts';
import { bit } from '../src/core/lines.ts';
import { puzzleFor } from '../src/core/puzzles.ts';
import { mulberry32 } from '../src/core/rng.ts';
import { LEVELS, SIZES } from '../src/core/types.ts';
import type { Level, Puzzle } from '../src/core/types.ts';
import { findHint } from '../src/kit/hint.ts';

/** The belts of what the kit does by itself. */
const KIT_BELT: Record<string, Level> = { 'hidden single': 1, 'naked single': 1, 'naked subset': 5, 'hidden subset': 5, 'x-wing': 6 };

/** The cell a hint names on this board, once everything about the hint has been looked at. */
function check(puzzle: Puzzle, board: number[], name: string): number {
  const { size, level, cages, solution } = puzzle;
  const hint = findHint(board, geometryOf(size), { tools: hintTools(size, cages) });
  assert.ok(hint, `${name}: no way on`);
  assert.equal(board[hint.cell], 0, `${name}: that cell has its digit`);
  assert.equal(hint.digit, solution[hint.cell], `${name}: wrong digit`);
  for (const step of hint.way) {
    const belt = step.technique === 'rule' ? BELT_OF[step.rule.tool] : KIT_BELT[step.technique];
    assert.ok(belt <= level, `${name}: a ${step.technique} of belt ${belt}`);
    if (step.technique === 'rule') {
      for (const [cell, digit] of step.out) assert.notEqual(digit, solution[cell], `${name}: ${step.rule.tool} rules out a digit that is right`);
    }
  }
  return hint.cell;
}

test('hints lead through every kind of puzzle, and ask for nothing above its belt', () => {
  for (const size of SIZES) {
    for (const level of LEVELS) {
      const puzzle = puzzleFor({ size, level, number: 7 });
      const board = puzzle.solution.map(() => 0);
      while (board.includes(0)) {
        const cell = check(puzzle, board, `${size}-${level}-7`);
        board[cell] = puzzle.solution[cell];
      }
    }
  }
});

test('there is a hint on a board that was filled in any order', () => {
  const random = mulberry32(5);
  for (const size of SIZES) {
    for (const level of LEVELS) {
      for (let number = 10; number < 20; number++) {
        const puzzle = puzzleFor({ size, level, number });
        const board = puzzle.solution.map((digit) => (random() < 0.5 ? digit : 0));
        if (board.includes(0)) check(puzzle, board, `${size}-${level}-${number}`);
      }
    }
  }
});

test('a rule is right for any marks that leave the solution open', () => {
  const random = mulberry32(9);
  for (const size of SIZES) {
    const { cages, solution } = puzzleFor({ size, level: 6, number: 3 });
    const rules = hintTools(size, cages).filter((tool) => typeof tool !== 'string').flat();
    for (const rule of rules) {
      for (let round = 0; round < 4; round++) {
        const marks = rule.cells.map((cell) => bit(solution[cell]) | (Math.floor(random() * (1 << size)) & Math.floor(random() * (1 << size))));
        const kept = rule.keep(marks);
        assert.ok(kept, `${rule.tool} finds nothing that fits`);
        kept.forEach((mask, j) => {
          assert.ok(mask & bit(solution[rule.cells[j]]), `${rule.tool} strikes a digit of the solution`);
          assert.equal(mask & ~marks[j], 0, `${rule.tool} brings a digit back`);
        });
      }
    }
  }
});
