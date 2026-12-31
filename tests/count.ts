import type { Cage } from '../src/core/types.ts';

/**
 * How many solutions a board has, up to `most`, by trying digits cell by cell.
 *
 * It shares no code with the solver of the game, and that is its use: a slip in
 * the solver cannot repeat itself here. It knows three things: a digit comes
 * once in a row, once in a column, and a cage has to be able to reach its target.
 */
export function countSolutions(size: number, cages: readonly Cage[], most = 2): number {
  const cells = size * size;
  const digits = new Array<number>(cells).fill(0);
  const rows = new Array<number>(size).fill(0);
  const cols = new Array<number>(size).fill(0);
  const cageOf = new Array<number>(cells).fill(-1);
  cages.forEach((cage, k) => cage.cells.forEach((cell) => (cageOf[cell] = k)));
  if (cageOf.includes(-1)) throw new Error('a cell without a cage');

  const reaches = ({ cells: own, sign, target }: Cage): boolean => {
    let sum = 0;
    let product = 1;
    let open = 0;
    for (const cell of own) {
      if (digits[cell] === 0) open++;
      sum += digits[cell];
      product *= digits[cell] || 1;
    }
    if (sign === '+') return open === 0 ? sum === target : sum + open <= target && sum + open * size >= target;
    if (sign === '×') return open === 0 ? product === target : target % product === 0 && product * size ** open >= target;
    const [a, b] = [digits[own[0]], digits[own[1]]];
    if (open === 2) return true;
    if (open === 1) {
      const set = a || b;
      if (sign === '−') return set - target >= 1 || set + target <= size;
      return set * target <= size || set % target === 0;
    }
    return sign === '−' ? Math.abs(a - b) === target : a === b * target || b === a * target;
  };

  // The cell with the fewest digits that fit is tried first.
  const fitting = (cell: number): number[] => {
    const out: number[] = [];
    const r = Math.floor(cell / size);
    const c = cell % size;
    for (let digit = 1; digit <= size; digit++) {
      if ((rows[r] | cols[c]) & (1 << digit)) continue;
      digits[cell] = digit;
      if (reaches(cages[cageOf[cell]])) out.push(digit);
    }
    digits[cell] = 0;
    return out;
  };

  let found = 0;
  const go = (left: number): void => {
    if (left === 0) {
      found++;
      return;
    }
    let best = -1;
    let choices: number[] = [];
    for (let cell = 0; cell < cells; cell++) {
      if (digits[cell]) continue;
      const fit = fitting(cell);
      if (best < 0 || fit.length < choices.length) {
        best = cell;
        choices = fit;
        if (fit.length === 0) return;
        if (fit.length === 1) break;
      }
    }
    const r = Math.floor(best / size);
    const c = best % size;
    for (const digit of choices) {
      digits[best] = digit;
      rows[r] |= 1 << digit;
      cols[c] |= 1 << digit;
      go(left - 1);
      digits[best] = 0;
      rows[r] &= ~(1 << digit);
      cols[c] &= ~(1 << digit);
      if (found >= most) return;
    }
  };
  go(cells);
  return found;
}
