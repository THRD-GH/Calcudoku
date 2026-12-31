import { linesOf } from './lines.ts';
import { mulberry32, shuffle } from './rng.ts';
import { SIGNS } from './types.ts';
import type { Cage, Sign } from './types.ts';

export interface Board {
  solution: number[];
  cages: Cage[];
}

/** How often a cage of two, three or four cells is asked for. Four is the largest there is. */
export type Shares = readonly [two: number, three: number, four: number];

/** Row by row. Rows that fit can always be completed to a full board, so only the row itself may have to go back. */
function fillDigits(size: number, rnd: () => number): number[] {
  const solution: number[] = [];
  const taken = new Array<number>(size).fill(0);
  for (let r = 0; r < size; r++) {
    const place = (c: number, inRow: number): boolean => {
      if (c === size) return true;
      for (const digit of shuffle(Array.from({ length: size }, (_, i) => i + 1), rnd)) {
        const mark = 1 << digit;
        if ((inRow | taken[c]) & mark) continue;
        solution[r * size + c] = digit;
        taken[c] |= mark;
        if (place(c + 1, inRow | mark)) return true;
        taken[c] &= ~mark;
      }
      return false;
    };
    place(0, 0);
  }
  return solution;
}

function beside(size: number, cell: number): number[] {
  const { row, col } = linesOf(size);
  const out: number[] = [];
  if (row[cell] > 0) out.push(cell - size);
  if (row[cell] < size - 1) out.push(cell + size);
  if (col[cell] > 0) out.push(cell - 1);
  if (col[cell] < size - 1) out.push(cell + 1);
  return out;
}

/** Cuts the board into cages. Null if a cell is left on its own with no cage to join. */
function cutCages(size: number, shares: Shares, rnd: () => number): number[][] | null {
  const cageOf = new Array<number>(size * size).fill(-1);
  const cages: number[][] = [];
  const whole = shares.reduce((a, b) => a + b, 0);
  const wanted = (): number => {
    let left = rnd() * whole;
    for (let i = 0; i < shares.length; i++) {
      left -= shares[i];
      if (left < 0) return i + 2;
    }
    return 2;
  };
  for (const start of shuffle(Array.from({ length: size * size }, (_, i) => i), rnd)) {
    if (cageOf[start] >= 0) continue;
    const cage = [start];
    cageOf[start] = cages.length;
    for (let left = wanted() - 1; left > 0; left--) {
      const free = [...new Set(cage.flatMap((cell) => beside(size, cell)))].filter((cell) => cageOf[cell] < 0);
      if (free.length === 0) break;
      const next = free[Math.floor(rnd() * free.length)];
      cageOf[next] = cages.length;
      cage.push(next);
    }
    cages.push(cage);
  }
  // A cell left on its own joins the smallest cage beside it.
  for (const [k, cage] of cages.entries()) {
    if (cage.length !== 1) continue;
    const near = [...new Set(beside(size, cage[0]).map((cell) => cageOf[cell]))]
      .filter((o) => cages[o].length > 0 && cages[o].length < shares.length + 1)
      .sort((a, b) => cages[a].length - cages[b].length || a - b);
    if (near.length === 0) return null;
    cages[near[0]].push(cage[0]);
    cageOf[cage[0]] = near[0];
    cages[k] = [];
  }
  return cages
    .filter((cage) => cage.length > 0)
    .map((cage) => cage.sort((a, b) => a - b))
    .sort((a, b) => a[0] - b[0]);
}

/** Two cells may have any sign that comes out even, larger cages add or multiply. */
function giveSign(cells: number[], solution: number[], rnd: () => number): Cage {
  const digits = cells.map((cell) => solution[cell]);
  const sum = digits.reduce((a, b) => a + b, 0);
  const product = digits.reduce((a, b) => a * b, 1);
  const choices: [Sign, number, number][] = [
    ['+', sum, 10],
    ['×', product, 11],
  ];
  if (cells.length === 2) {
    const large = Math.max(...digits);
    const small = Math.min(...digits);
    choices.push(['−', large - small, 12]);
    if (large % small === 0) choices.push(['÷', large / small, 24]);
  }
  let left = Math.floor(rnd() * choices.reduce((all, [, , weight]) => all + weight, 0));
  for (const [sign, target, weight] of choices) {
    left -= weight;
    if (left < 0) return { cells, sign, target };
  }
  throw new Error('no sign was chosen');
}

/**
 * One board out of one seed, the same on every device. Null if it is not worth
 * a second look: a cell without a cage, or one of the four signs missing.
 * Whether it has one solution is for the solver to say.
 */
export function makeBoard(size: number, shares: Shares, seed: number): Board | null {
  const rnd = mulberry32(seed);
  const solution = fillDigits(size, rnd);
  const cut = cutCages(size, shares, rnd);
  if (!cut) return null;
  const cages = cut.map((cells) => giveSign(cells, solution, rnd));
  if (!SIGNS.every((sign) => cages.some((cage) => cage.sign === sign))) return null;
  return { solution, cages };
}
