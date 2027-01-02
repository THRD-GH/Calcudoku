/**
 * The help shows a puzzle and explains it, so its words and its pictures are held against
 * the game here: somebody who learns the rules from it has to be able to believe it.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makesTarget } from '../src/core/cages.ts';
import { puzzleFor } from '../src/core/generator.ts';
import { digitsOf, linesOf } from '../src/core/lines.ts';
import { SIZES, displayPuzzleId } from '../src/core/types.ts';
import type { Cage } from '../src/core/types.ts';
import * as help from '../src/ui/help-text.ts';
import { TOOLS, fullName } from '../src/ui/tools.ts';
import { countSolutions } from './count.ts';

const { EXAMPLE, STEPS, CAGES } = help;
const plain = (text: string): string => text.replaceAll('\u00a0', ' ');
const sorted = (digits: Iterable<number>): number[] => [...digits].sort((a, b) => a - b);

/** The cage of the example that the words call by its number and sign. */
function cageCalled(name: string): Cage {
  const found = EXAMPLE.cages.filter(({ target, sign }) => `${target}${sign}` === name);
  assert.equal(found.length, 1, `one cage called ${name}`);
  return found[0];
}

/** Every way to fill a cage of the example by itself, found by trying them all. */
function fillings(cage: Cage): number[][] {
  const { peers } = linesOf(EXAMPLE.size);
  let ways: number[][] = [[]];
  for (const cell of cage.cells) {
    const fits = (way: number[], digit: number): boolean => !way.some((other, k) => other === digit && peers[cell].includes(cage.cells[k]));
    ways = ways.flatMap((way) => [1, 2, 3, 4].filter((digit) => fits(way, digit)).map((digit) => [...way, digit]));
  }
  return ways.filter((way) => makesTarget(cage, way));
}

/** What a picture has in each cell: one digit is an answer, several are marks. */
const shown = (step: number): number[][] => {
  const { values, marks } = help.positionOf(STEPS[step]);
  return values.map((value, cell) => (value ? [value] : digitsOf(marks[cell])));
};

test('the example is a puzzle of the game, and has one solution', () => {
  const { size, level, number, solution, cages } = puzzleFor({ size: 4, level: 1, number: 125 });
  assert.deepEqual({ size, level, number, solution, cages }, EXAMPLE);
  assert.equal(countSolutions(EXAMPLE.size, EXAMPLE.cages), 1);
  assert.equal(help.ABOUT_EXAMPLE, 'Puzzle KCE1-125, a white belt on the Easy board.');
});

test('its first picture has the marks of the cages that can be filled with one set of digits', () => {
  const named = [...STEPS[0].says.matchAll(/(\d+[+−×÷]) is (\d) and (\d)/g)];
  assert.equal(named.length, 3);
  const picture = shown(0);
  const seen: number[] = [];
  for (const [, name, a, b] of named) {
    const cage = cageCalled(name);
    const ways = fillings(cage);
    assert.ok(ways.every((way) => String(sorted(way)) === `${a},${b}`), `${name} is ${a} and ${b}`);
    for (const [j, cell] of cage.cells.entries()) assert.deepEqual(picture[cell], sorted(new Set(ways.map((way) => way[j]))), `marks in cell ${cell}`);
    seen.push(...cage.cells);
  }
  assert.deepEqual(sorted(seen), STEPS[0].look);
  assert.ok(picture.every((digits, cell) => seen.includes(cell) || digits.length === 0), 'nothing in the other cells');
});

test('its second picture follows from the first, as the words say', () => {
  const [before, after] = [shown(0), shown(1)];
  const inTopRow = (digit: number): number[] => [0, 1, 2, 3].filter((cell) => before[cell].includes(digit));
  assert.match(STEPS[1].says, /^Only the first cell of the top row can be 2, so the cell under it is 1\. Then the 1 of the top row has to be in the last cell, with the 4 under it\.$/);
  assert.deepEqual(inTopRow(2), [0]);
  assert.deepEqual(after[0], [2]);
  assert.deepEqual(after[4], before[4].filter((digit) => digit !== 2));
  assert.deepEqual(inTopRow(1), [0, 3]);
  assert.deepEqual(after[3], [1]);
  assert.deepEqual(after[7], before[7].filter((digit) => digit !== 1));
  const changed = after.flatMap((digits, cell) => (String(digits) === String(before[cell]) ? [] : [cell]));
  assert.deepEqual(changed, STEPS[1].look);
  for (const cell of changed) assert.deepEqual(after[cell], [EXAMPLE.solution[cell]]);
});

test('its last picture is the solution, and names the cages with a digit twice', () => {
  assert.deepEqual(shown(2), EXAMPLE.solution.map((digit) => [digit]));
  const named = [...plain(STEPS[2].says).matchAll(/(\d+×) is (\d × \d × \d)/g)];
  for (const [, name, sum] of named) {
    const { cells, target } = cageCalled(name);
    const digits = sum.split(' × ').map(Number);
    assert.deepEqual(digits, sorted(cells.map((cell) => EXAMPLE.solution[cell])));
    assert.equal(digits.reduce((a, b) => a * b), target);
  }
  const twice = EXAMPLE.cages.filter(({ cells }) => new Set(cells.map((cell) => EXAMPLE.solution[cell])).size < cells.length);
  assert.match(STEPS[2].says, /Two cages here have a digit twice/);
  assert.deepEqual(named.map(([, name]) => name), twice.map(({ target, sign }) => `${target}${sign}`));
  assert.deepEqual(STEPS[2].look, sorted(twice.flatMap(({ cells }) => cells)));
});

test('there is a cage for each sign, and each makes its number', () => {
  assert.deepEqual(CAGES.map(({ target }) => target.slice(-1)), ['+', '−', '×', '÷']);
  for (const { target, digits, sum } of CAGES) {
    const sign = target.slice(-1) as Cage['sign'];
    assert.ok(makesTarget({ cells: digits.map((_, i) => i), sign, target: Number(target.slice(0, -1)) }, digits), target);
    const [left, right] = sum.split(' = ');
    const parts = left.split(` ${sign} `).map(Number);
    assert.deepEqual(sorted(parts), sorted(digits), sum);
    const worth = parts.reduce((a, b) => (sign === '+' ? a + b : sign === '−' ? a - b : sign === '×' ? a * b : a / b));
    assert.equal(`${worth}${sign}`, target);
    assert.equal(String(worth), right);
  }
});

test('the name of a puzzle and the sums of a whole row are right', () => {
  assert.match(help.PUZZLES[0], /^KCD4-104 is puzzle 104 of the blue belt on the Difficult board\. E, M, D and X are the boards Easy, Medium, Difficult and Extreme, and 1 to 6 the belts from white to black\.$/);
  assert.equal(displayPuzzleId({ size: 6, level: 4, number: 104 }), 'KCD4-104');
  assert.deepEqual(help.TOTALS, [
    { board: '4×4', added: '10', multiplied: '24' },
    { board: '5×5', added: '15', multiplied: '120' },
    { board: '6×6', added: '21', multiplied: '720' },
    { board: '7×7', added: '28', multiplied: '5,040' },
  ]);
  assert.equal(help.TOTALS.length, SIZES.length);
});

test('it has the tools in the order of the keys, and says which of them have to be held', () => {
  assert.deepEqual(Object.keys(help.TOOLS_DO), Object.keys(TOOLS));
  const holds = { marksNeedsHold: false, checkNeedsHold: true, hintNeedsHold: true, undoNeedsHold: true, clearNeedsHold: false };
  const names = Object.values(TOOLS).map((tool) => fullName(tool, holds));
  assert.deepEqual(names, ['Table', 'Marks', 'Check (hold)', 'Calculator', 'Hint (hold)', 'Pause', 'Undo (hold)', 'Redo (hold)', 'Clear']);
});

test('every line of it is made of whole sentences', () => {
  const { RULES, MORE_RULES, ABOUT_EXAMPLE, WRITING, ABOUT_HOLDS, TOOLS_DO, ON_THE_BAR, ABOUT_BELTS, BELTS_ASK, PUZZLES, ON_YOUR_DEVICE, KEYBOARD } = help;
  const lines = [RULES, MORE_RULES, ABOUT_EXAMPLE, STEPS.map(({ says }) => says), WRITING, ABOUT_HOLDS, Object.values(TOOLS_DO), ON_THE_BAR, ABOUT_BELTS, Object.values(BELTS_ASK), PUZZLES, ON_YOUR_DEVICE, KEYBOARD].flat();
  for (const line of lines) {
    assert.match(line, /^[A-Z−].*[^ .]\.$/, line);
    assert.doesNotMatch(line, / {2}| [.,]|undefined|NaN|Infinity|\u2014/, line);
    for (const next of plain(line).split('. ').slice(1)) assert.match(next, /^(“?[A-Z]|4÷|2×)/, line);
  }
});
