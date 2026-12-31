/**
 * Every sentence of a hint is read again here and held against the solution. A hint that
 * gives the right digit for a reason that is not so would be worse than none.
 */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makesTarget } from '../src/core/cages.ts';
import { puzzleFor } from '../src/core/generator.ts';
import { geometryOf, hintTools } from '../src/core/hints.ts';
import type { Reason } from '../src/core/hints.ts';
import { digitsOf, isOne, linesOf } from '../src/core/lines.ts';
import { unused } from '../src/core/possible.ts';
import { randomFrom } from '../src/core/rng.ts';
import { LEVELS, SIZES } from '../src/core/types.ts';
import type { Cage, Level, Puzzle, Size } from '../src/core/types.ts';
import { findHint } from '../src/kit/hint.ts';
import type { Hint, HintStep } from '../src/kit/hint.ts';
import { hintText } from '../src/ui/hint-text.ts';

const CELL = /R(\d)C(\d)/g;

/** What a sum on paper comes to. */
function worth(sum: string): number {
  assert.match(sum, /^[\d,()+−×÷ ]+$/);
  return Number(new Function(`return ${sum.replaceAll(',', '').replaceAll('−', '-').replaceAll('×', '*').replaceAll('÷', '/')}`)());
}

/** Every way to fill a cage, found by trying them all. `can` says what a cell may take. */
function fillings(size: number, cage: Cage, can: (cell: number, digit: number) => boolean): number[][] {
  const { peers } = linesOf(size);
  let ways: number[][] = [[]];
  for (const [j, cell] of cage.cells.entries()) {
    ways = ways.flatMap((way) =>
      Array.from({ length: size }, (_, i) => i + 1)
        .filter((digit) => can(cell, digit) && !cage.cells.slice(0, j).some((other, k) => peers[cell].includes(other) && way[k] === digit))
        .map((digit) => [...way, digit]),
    );
  }
  return ways.filter((way) => makesTarget(cage, way));
}

/** Holds a hint against the solution. Gives back the kinds of sentence that were in it. */
function check(puzzle: Puzzle, board: readonly number[], hint: Hint<Reason>): string[] {
  const { size, solution, cages } = puzzle;
  const { title, answer, cells, ...text } = hintText(puzzle, board, hint);
  // The sum of a cage has other spaces in it, so that it stays on one line.
  const why = text.why.replaceAll('\u00a0', ' ');
  const here = `${size}×${size}, belt ${puzzle.level}, number ${puzzle.number}, board ${board.join('')}\n${title}\n${answer}\n${why}\n`;
  const right = (good: boolean, what: string): void => assert.ok(good, `${what}: ${here}`);
  const kinds: string[] = [title];

  const cellsIn = (text: string): number[] => [...text.matchAll(CELL)].map(([, r, c]) => (Number(r) - 1) * size + Number(c) - 1);
  const digitsIn = (text: string): number[] => (text.match(/\d+/g) ?? []).map(Number);
  const lineOf = (text: string): number[] => {
    const [, kind, number] = /(row|column) (\d)/.exec(text)!;
    return linesOf(size).lines[Number(number) - 1 + (kind === 'row' ? 0 : size)];
  };
  const all = (list: number[], times: boolean): number => list.reduce((a, b) => (times ? a * b : a + b), times ? 1 : 0);
  /** Goes through every place where this is said, so that no sentence of its kind is passed over. */
  const each = (pattern: RegExp, kind: string, look: (...parts: string[]) => boolean): void => {
    for (const [, ...parts] of why.matchAll(pattern)) {
      right(look(...parts), kind);
      kinds.push(kind);
    }
  };

  right(!/undefined|NaN|null|Infinity|  |\.\.|, \.|\(\)/.test(`${title} ${answer} ${why}`), 'a hole in the words');
  right(/^[A-Z].*\.$/.test(why) && /^R\dC\d is \d\./.test(answer), 'not a whole sentence');
  right(cellsIn(answer)[0] === hint.cell && hint.digit === solution[hint.cell] && answer.includes(`is ${hint.digit}.`), 'the answer');
  right(cells[0] === hint.cell && new Set(cells).size === cells.length && cells.every((cell) => cell >= 0 && cell < size * size), 'the cells to look at');
  right(cellsIn(why).every((cell) => cells.includes(cell) || why.includes(`cage at R${Math.floor(cell / size) + 1}C${(cell % size) + 1}`)), 'a cell that is named and not marked');

  // What is said about cages. After that the names of cages would only be in the way.
  each(/the (\d+[+−×÷]) cage at (R\dC\d)/gi, 'a cage by its name', (name, at) => cages.some(({ cells: [first], sign, target }) => `${target}${sign}` === name && first === cellsIn(at)[0]));
  const cage = cages.find(({ cells: [first] }) => first === cellsIn(/cage at (R\dC\d)/.exec(why)?.[1] ?? '')[0]);
  const held = (cage?.cells ?? []).map((cell) => solution[cell]).sort((a, b) => a - b);
  each(/(?:can only be|[Oo]nly) (\d (?:[+−×÷] \d.*?))(?:\.|, so| fits| makes)/g, 'the sums of a cage', (sums) => sums.split(/, | or /).some((sum) => digitsIn(sum).sort((a, b) => a - b).join() === held.join()));
  each(/(\d(?: [+−×÷] \d)+) makes (\d+)/g, 'what a sum makes', (sum, target) => worth(sum) === Number(target));
  each(/cage at R\dC\d has (.*?) already/g, 'the digits it has already', (has) => {
    const said = has.split(/, | and /).flatMap((part) => new Array(part.startsWith('two') ? 2 : part.startsWith('three') ? 3 : 1).fill(digitsIn(part)[0]));
    return said.join() === cage!.cells.map((cell) => board[cell]).filter(Boolean).sort((a, b) => a - b).join();
  });
  each(/it has (.*?) in ((?:row|column) \d)/g, 'the digits it has in a line', (has, line) => digitsIn(has).every((digit) => cage!.cells.some((cell) => lineOf(line).includes(cell) && solution[cell] === digit)));
  const marks = unused(size, board).map(digitsOf);
  each(/it has (.*?) in ((?:row|column) \d)\. So no other cell of .*? can take (?:it|them)\./g, 'the rest of that line', (has, line) => {
    const loses = lineOf(line).filter((cell) => !cage!.cells.includes(cell) && digitsIn(has).some((digit) => marks[cell].includes(digit)));
    return loses.length > 0 && loses.every((cell) => cells.includes(cell) && !digitsIn(has).includes(solution[cell]));
  });

  // Why a digit goes where it goes in a cage, worked out once more by trying everything.
  if (cage) {
    const open = cage.cells.filter((cell) => board[cell] === 0);
    const byBoard = fillings(size, cage, (cell, digit) => marks[cell].includes(digit));
    const byCage = fillings(size, cage, (cell, digit) => (board[cell] || digit) === digit);
    const sets = (ways: number[][]): string => [...new Set(ways.map((way) => [...way].sort((a, b) => a - b).join()))].sort().join(' ');
    const spare = new Set(byBoard.flatMap((way) => way.filter((_, j) => board[cage.cells[j]] === 0)));
    const takes = (ways: number[][], cell: number): Set<number> => new Set(ways.map((way) => way[cage.cells.indexOf(cell)]));
    each(/(can only be|[Oo]nly) \d [+−×÷] \d/g, 'whether rows and columns have a part in it', () => why.includes('Because of the digits in its rows and columns') || sets(byBoard) === sets(byCage));
    each(/\. No digit comes twice in a row or column, so ((?:R\dC\d|, | and )+) (is|can only be|cannot be) ([\d, or]+)/g, 'its own rows and columns', (where, how, digits) =>
      cellsIn(where).every((cell) => {
        const named = digitsIn(digits);
        return how === 'cannot be' ? named.every((digit) => !takes(byCage, cell).has(digit)) : [...takes(byCage, cell)].every((digit) => named.includes(digit) || !marks[cell].includes(digit));
      }),
    );
    each(/only the (\d) fits in (R\dC\d)/g, 'nothing else fits', (digit, at) => [...spare].every((other) => other === Number(digit) || !marks[cellsIn(at)[0]].includes(other)));
    each(/the (\d) fits only in (R\dC\d)/g, 'no other place', (digit, at) => open.every((cell) => cell === cellsIn(at)[0] || !marks[cell].includes(Number(digit))) && byBoard.every((way) => way.includes(Number(digit))));
    each(/However (?:the .*?|it) is filled, ((?:R\dC\d|, | and )+) (is|can only be|cannot be) ([\d, or]+)/g, 'however it is filled', (where, how, digits) =>
      cellsIn(where).every((cell) => (how === 'cannot be' ? digitsIn(digits).every((digit) => !takes(byBoard, cell).has(digit)) : [...takes(byBoard, cell)].every((digit) => digitsIn(digits).includes(digit)))),
    );
    each(/However .*? is filled, it has (.*?) in ((?:row|column) \d)/g, 'a digit it always has', (has, line) =>
      digitsIn(has).every((digit) => byBoard.every((way) => way.some((it, j) => it === digit && lineOf(line).includes(cage.cells[j])))),
    );
  }

  // What is said about cells.
  const plain = why.replaceAll(/the \d+[+−×÷] cage at R\dC\d/gi, 'that cage');
  const say = (pattern: RegExp, kind: string, look: (...parts: string[]) => boolean): void => {
    for (const [, ...parts] of plain.matchAll(pattern)) {
      right(look(...parts), kind);
      kinds.push(kind);
    }
  };
  const SOME = '(R\\dC\\d(?:(?:, | and )R\\dC\\d)*)';
  say(new RegExp(`${SOME} (?:is|can only be) (\\d(?:(?:, | or )\\d)*)(?=[.,]| and| between)`, 'g'), 'what is left for a cell', (where, left) => cellsIn(where).every((cell) => digitsIn(left).includes(solution[cell])));
  say(new RegExp(`${SOME} cannot be (\\d(?:(?:, | or )\\d)*)`, 'g'), 'what has gone from a cell', (where, gone) => cellsIn(where).every((cell) => !digitsIn(gone).includes(solution[cell])));
  say(/only the (\d) fits in (R\dC\d)/g, 'only this digit fits', (digit, at) => solution[cellsIn(at)[0]] === Number(digit));
  say(/the (\d) fits only in (R\dC\d)/g, 'it fits only here', (digit, at) => solution[cellsIn(at)[0]] === Number(digit));
  say(/In ((?:row|column) \d) only (R\dC\d) can still take a (\d)/g, 'one place in a line', (line, at, digit) => lineOf(line).includes(cellsIn(at)[0]) && solution[cellsIn(at)[0]] === Number(digit));
  say(/(Row \d) and (column \d) already have (.*?) between them\. That leaves only (\d) for (R\dC\d)/g, 'one digit for a cell', (r, c, others, digit, at) => {
    const around = [...lineOf(r.toLowerCase()), ...lineOf(c)].map((cell) => board[cell]);
    return digitsIn(others).length === size - 1 && digitsIn(others).every((other) => around.includes(other)) && solution[cellsIn(at)[0]] === Number(digit);
  });
  say(new RegExp(`In ((?:row|column) \\d), ${SOME} can only be (.*?) between them\\. So no other cell of .*? can take those digits`, 'g'), 'these digits and no others', (line, where, digits) =>
    cellsIn(where).length === digitsIn(digits).length && cellsIn(where).every((cell) => lineOf(line).includes(cell) && marks[cell].every((digit) => digitsIn(digits).includes(digit))),
  );
  say(new RegExp(`In ((?:row|column) \\d) the digits (.*?) can only go in ${SOME}\\. So nothing else fits there`, 'g'), 'these cells and no others', (line, digits, where) =>
    cellsIn(where).length === digitsIn(digits).length && lineOf(line).every((cell) => cellsIn(where).includes(cell) || !digitsIn(digits).some((digit) => marks[cell].includes(digit))),
  );
  say(/In (row|column)s (\d) and (\d) the (\d) can only go in (row|column)s (\d) and (\d)\. So no other cell/g, 'two lines for one digit', (kind, a, b, digit, other, c, d) => {
    const across = [c, d].flatMap((n) => lineOf(`${other} ${n}`));
    return kind !== other && [a, b].flatMap((n) => lineOf(`${kind} ${n}`)).every((cell) => across.includes(cell) || !marks[cell].includes(Number(digit)));
  });

  // The sum of a whole line, and what follows from it.
  const total = /^(?:First: )?(Rows?|Columns?) (\d)(?: and (\d))? (add|multipl)\S* up to ([\d,]+)\. (Without|With) (.*?) (?:it makes|they make) (.*?)\. (.*)$/.exec(plain);
  if (total) {
    const [, kind, a, b, how, whole, side, where, sum, so] = total;
    const times = how === 'multipl';
    const line = [a, b].filter(Boolean).flatMap((n) => lineOf(`${kind.toLowerCase().replace(/s$/, '')} ${n}`));
    right(worth(whole) === all(line.map((cell) => solution[cell]), times), 'what the line comes to');
    const [left, result = left] = sum.split(' = ');
    right(worth(left) === worth(result), 'the sum');
    const [first, second] = where.split(' in place of ');
    const [extra, missing] = second ? [cellsIn(first), cellsIn(second)] : side === 'With' ? [cellsIn(where), []] : [[], cellsIn(where)];
    right(extra.every((cell) => !line.includes(cell)) && missing.every((cell) => line.includes(cell)), 'inside and outside');
    const now = line.filter((cell) => !missing.includes(cell)).concat(extra).map((cell) => solution[cell]);
    right(worth(result) === all(now, times), 'what it makes');
    const pair = [...extra, ...missing].map((cell) => solution[cell]);
    const then = /These two then (?:add|multiply) up to (\d+)/.exec(so);
    if (then) right(Number(then[1]) === all(pair, times), 'what the two come to');
    const theirs = then && cages.find((it) => [...extra, ...missing].every((cell) => it.cells.includes(cell)));
    const both = /Both are in the (\d+[+−×÷]) cage at (R\dC\d), so/.exec(why);
    right(theirs ? both !== null && both[1] === `${theirs.target}${theirs.sign}` && cellsIn(both[2])[0] === theirs.cells[0] : both === null, 'the cage that both are in');
    if (theirs) kinds.push('both in one cage');
    const [, x, by, word, y] = /(?:^|[^s] )(R\dC\d) is then (?:(\d+) )?(more than|less than|times|the same as) (R\dC\d)/.exec(so) ?? [];
    if (x) {
      const [p, q] = [solution[cellsIn(x)[0]], solution[cellsIn(y)[0]]];
      right({ 'more than': p === q + Number(by), 'less than': p === q - Number(by), times: p === q * Number(by), 'the same as': p === q }[word]!, 'one against the other');
      kinds.push(word);
    }
    const [, m, one, n, other] = /(\d+) times (R\dC\d) is then (\d+) times (R\dC\d)/.exec(so) ?? [];
    if (m) right(Number(m) * solution[cellsIn(one)[0]] === Number(n) * solution[cellsIn(other)[0]], 'one against the other, times');
    if (m) kinds.push('times both');
    right(Boolean(then || x || m) || pair.length === 1, 'nothing follows from the sum');
    kinds.push(`a sum with ${side.toLowerCase()}${second ? ' in place of' : ''}, ${pair.length}`);
  }
  right(kinds.length > 1, 'nothing in it could be checked');
  return kinds;
}

/** All of these have to come up, or a mistake in one of them would not be seen. */
function allSeen(seen: string[], wanted: string[]): void {
  for (const kind of wanted) assert.ok(seen.includes(kind), `no "${kind}" among ${[...new Set(seen)].join(', ')}`);
}

test('what a hint says is so, from hint to hint', () => {
  const seen: string[] = [];
  for (const size of SIZES) {
    for (const level of LEVELS) {
      const puzzle = puzzleFor({ size, level, number: 9 });
      const board = puzzle.solution.map(() => 0);
      while (board.includes(0)) {
        const hint = findHint(board, geometryOf(size), { tools: hintTools(size, puzzle.cages) })!;
        seen.push(...check(puzzle, board, hint));
        board[hint.cell] = hint.digit;
      }
    }
  }
  allSeen(seen, ['Hidden single', 'Naked single', 'one digit for a cell', 'one place in a line', 'Last cell of a cage', 'One set of digits', 'Several sets of digits']);
});

test('what a hint says is so, for every deduction with a cage or a sum', () => {
  const random = randomFrom(31);
  const seen: string[] = [];
  for (const size of SIZES) {
    for (const number of [1, 2, 3, 4, 5, 6]) {
      const puzzle = puzzleFor({ size, level: number as Level, number });
      const { solution, cages } = puzzle;
      const rules = hintTools(size, cages).filter((tool) => typeof tool !== 'string').flat();
      for (let round = 0; round < 40; round++) {
        const share = random() * 0.8;
        const board = solution.map((digit) => (random() < share ? digit : 0));
        const marks = unused(size, board);
        // Where one digit is left for a cell a hint would say that, and not look any further.
        if (board.some((digit, cell) => digit === 0 && isOne(marks[cell]))) continue;
        for (const rule of rules) {
          const kept = rule.keep(rule.cells.map((cell) => marks[cell]))!;
          const news = rule.cells.filter((cell, j) => marks[cell] & ~kept[j]);
          const left = (cell: number): number => kept[rule.cells.indexOf(cell)];
          const step = (cells: number[]): HintStep<Reason> => ({
            technique: 'rule',
            rule,
            units: [],
            clears: [],
            cells,
            digits: digitsOf(cells.reduce((all, cell) => all | left(cell), 0)),
            out: cells.flatMap((cell) => digitsOf(marks[cell] & ~left(cell)).map((digit): [number, number] => [cell, digit])),
          });
          // The kit makes a step for each cell it settles, and one for all the others together.
          const settled = news.filter((cell) => isOne(left(cell)));
          const others = news.filter((cell) => !isOne(left(cell)));
          const hints = settled.map((cell): Hint<Reason> => ({ cell, digit: solution[cell], steps: 1, first: step([cell]), way: [] }));
          if (others.length > 0) hints.push({ cell: others[0], digit: solution[others[0]], steps: 2, first: step(others), way: [] });
          for (const hint of hints) seen.push(...check(puzzle, board, hint));
        }
      }
    }
  }
  allSeen(seen, ['Adding up a row', 'Multiplying up a column', 'Adding up two rows', 'Multiplying up two columns', 'A cage rules out a digit', 'A cage rules out digits']);
  allSeen(seen, ['a sum with without, 1', 'a sum with without, 2', 'a sum with with, 1', 'a sum with with, 2', 'a sum with with in place of, 2']);
  allSeen(seen, ['its own rows and columns', 'nothing else fits', 'no other place', 'however it is filled', 'a digit it always has', 'the rest of that line', 'more than', 'less than', 'times', 'the same as', 'times both', 'both in one cage']);
});

test('what a hint says is so, for pairs, triples and X-wings', () => {
  // They seldom come first. So here is a board for each of them, and its solution.
  const boards = [
    ['Naked pair', 'naked 2', '0000000054500030004042135', '3542121354542131354242135'],
    ['Hidden pair', 'hidden 2', '000001406002203045000406031024100263', '642531416352263145325416531624154263'],
    ['Naked triple', 'naked 3', '000500064205000602016304042106000400', '423561364215135642216354542136651423'],
    ['Hidden triple', 'hidden 3', '000500064205000602016304042106000400', '423561364215135642216354542136651423'],
    ['X-wing', 'fish 2', '3400000304430000014300435', '3451215324432515214321435'],
  ] as const;
  for (const [title, tool, ...both] of boards) {
    const [board, solution] = both.map((digits) => [...digits].map(Number));
    const size = Math.sqrt(board.length) as Size;
    const hint = findHint<Reason>(board, geometryOf(size), { tools: [tool] })!;
    const kinds = check({ size, level: 5, number: 1, solution, cages: [] }, board, hint);
    assert.equal(kinds[0], title);
  }
});
