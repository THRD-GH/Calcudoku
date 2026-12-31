import { allDigits, linesOf, lowest, popcount } from './lines.ts';
import { shuffle } from './rng.ts';
import type { Cage, Sign } from './types.ts';

/** How often a cage of two, three or four cells is asked for. */
export type Shares = readonly [two: number, three: number, four: number];

/** The most cells a cage can have. */
const LARGEST = 4;

/** Row by row. Rows that fit can always be completed to a full board, so only the row itself may have to go back. */
export function fillDigits(size: number, rnd: () => number): number[] {
  const solution: number[] = [];
  /** The digits that each column still needs, as bits. */
  const needs = new Array<number>(size).fill(allDigits(size));
  const place = (c: number, left: number): boolean => {
    if (c === size) return true;
    for (let free = left & needs[c]; free; ) {
      let mark = free;
      for (let skip = Math.floor(rnd() * popcount(free)); skip > 0; skip--) mark &= mark - 1;
      mark &= -mark;
      needs[c] &= ~mark;
      solution.push(lowest(mark));
      if (place(c + 1, left & ~mark)) return true;
      solution.pop();
      needs[c] |= mark;
      free &= ~mark;
    }
    return false;
  };
  for (let r = 0; r < size; r++) place(0, allDigits(size));
  return solution;
}

/** Cuts the board into cages. Null if a cell is left on its own with no cage to join. */
export function cutCages(size: number, shares: Shares, rnd: () => number): number[][] | null {
  const { beside } = linesOf(size);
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
      const free: number[] = [];
      for (const cell of cage) for (const next of beside[cell]) if (cageOf[next] < 0 && !free.includes(next)) free.push(next);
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
    const near = [...new Set(beside[cage[0]].map((cell) => cageOf[cell]))]
      .filter((o) => cages[o].length < LARGEST)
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
export function giveSign(cells: number[], solution: number[], rnd: () => number): Cage {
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
