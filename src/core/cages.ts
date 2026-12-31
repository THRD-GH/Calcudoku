import { allDigits, bit, linesOf } from './lines.ts';
import { SIGNS } from './types.ts';
import type { Cage } from './types.ts';

/** Whether these digits make the target of the cage. */
export function makesTarget({ sign, target }: Cage, digits: number[]): boolean {
  if (sign === '+') return digits.reduce((a, b) => a + b, 0) === target;
  if (sign === '×') return digits.reduce((a, b) => a * b, 1) === target;
  const [a, b] = digits[0] > digits[1] ? digits : [digits[1], digits[0]];
  return digits.length === 2 && (sign === '−' ? a - b === target : a === b * target);
}

function everyWay(size: number, cage: Cage): number[][] {
  const { cells, sign, target } = cage;
  const { row, col } = linesOf(size);
  const ways: number[][] = [];
  const now: number[] = [];
  const add = sign === '+';
  const times = sign === '×';
  const go = (at: number, total: number): void => {
    if (at === cells.length) {
      if (add || times ? total === target : makesTarget(cage, now)) ways.push([...now]);
      return;
    }
    const left = cells.length - at - 1;
    for (let digit = 1; digit <= size; digit++) {
      let clash = false;
      for (let k = 0; k < at && !clash; k++) {
        clash = now[k] === digit && (row[cells[k]] === row[cells[at]] || col[cells[k]] === col[cells[at]]);
      }
      if (clash) continue;
      const next = times ? total * digit : total + digit;
      if (add && (next + left > target || next + left * size < target)) continue;
      if (times && target % next !== 0) continue;
      now.push(digit);
      go(at + 1, next);
      now.pop();
    }
  };
  go(0, times ? 1 : 0);
  return ways;
}

/** Two ways use the same set of digits if this number is the same: three bits count each digit. */
export function setOf(way: number[]): number {
  let key = 0;
  for (const digit of way) key += 1 << (3 * (digit - 1));
  return key;
}

/** What marks leave of a cage. It is shared, so nobody may change it. */
export interface Left {
  /** The marks in its cells, in the cage's own order. */
  marks: readonly number[];
  /** The ways to fill it that those marks allow, as the digits of its cells. */
  ways: readonly number[][];
  /** What these ways need in each cell, as bits. */
  keep: readonly number[];
  /** How many different sets of digits they use. */
  sets: number;
}

/** Of these ways, the ones that the marks allow, and what follows from them. */
export function leaves(ways: readonly number[][], marks: readonly number[]): Left {
  const open: number[][] = [];
  const keep = marks.map(() => 0);
  const sets: number[] = [];
  for (const way of ways) {
    let fits = true;
    for (let j = 0; fits && j < marks.length; j++) fits = (marks[j] & bit(way[j])) !== 0;
    if (!fits) continue;
    open.push(way);
    for (let j = 0; j < marks.length; j++) keep[j] |= bit(way[j]);
    const set = setOf(way);
    if (!sets.includes(set)) sets.push(set);
  }
  return { marks, ways: open, keep, sets: sets.length };
}

/** The same number for all cages that are filled in the same ways: as many cells, the same of them in one line, the same sign and target. */
function kindOf(size: number, { cells, sign, target }: Cage): number {
  const { row, col } = linesOf(size);
  let kind = cells.length;
  for (let a = 1; a < cells.length; a++) {
    for (let b = 0; b < a; b++) kind = kind * 2 + (row[cells[a]] === row[cells[b]] || col[cells[a]] === col[cells[b]] ? 1 : 0);
  }
  return ((kind * 8 + size) * 4 + SIGNS.indexOf(sign)) * 4096 + target;
}

const known = new Map<number, Left>();

/**
 * A cage on an empty board. Only the cage and the rule for rows and columns count here,
 * nothing of what else is on the board.
 */
export function emptyCage(size: number, cage: Cage): Left {
  const kind = kindOf(size, cage);
  let left = known.get(kind);
  if (!left) {
    left = leaves(everyWay(size, cage), cage.cells.map(() => allDigits(size)));
    known.set(kind, left);
  }
  return left;
}
