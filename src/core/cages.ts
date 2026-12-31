import { linesOf } from './lines.ts';
import type { Cage } from './types.ts';

/** Whether these digits make the target of the cage. */
export function makesTarget({ sign, target }: Cage, digits: number[]): boolean {
  if (sign === '+') return digits.reduce((a, b) => a + b, 0) === target;
  if (sign === '×') return digits.reduce((a, b) => a * b, 1) === target;
  const [a, b] = digits[0] > digits[1] ? digits : [digits[1], digits[0]];
  return digits.length === 2 && (sign === '−' ? a - b === target : a === b * target);
}

/**
 * Every way to fill a cage, as the digits of its cells in the cage's own order.
 * Only the cage and the rule for rows and columns count here, nothing of what
 * else is on the board.
 */
export function waysToFill(size: number, cage: Cage): number[][] {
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
