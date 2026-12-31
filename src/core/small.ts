/**
 * What only goes for 4×4. There are just 576 ways to fill that board, so chance would make
 * some puzzles twice. On the other hand all of them can be looked through in no time.
 */
import { makesTarget } from './cages.ts';
import { linesOf } from './lines.ts';
import { SIGNS } from './types.ts';
import type { Cage } from './types.ts';

const SIZE = 4;
const CELLS = SIZE * SIZE;

let fills: number[][] | undefined;

/** Every way there is to fill the board with digits. */
export function everyFill(): readonly number[][] {
  if (fills) return fills;
  const { peers } = linesOf(SIZE);
  const all: number[][] = [];
  const now: number[] = [];
  const go = (cell: number): void => {
    if (cell === CELLS) {
      all.push([...now]);
      return;
    }
    for (let digit = 1; digit <= SIZE; digit++) {
      if (peers[cell].some((other) => other < cell && now[other] === digit)) continue;
      now[cell] = digit;
      go(cell + 1);
    }
  };
  go(0);
  fills = all;
  return all;
}

/** The eight ways to turn and mirror the board, each as the cell that comes to lie in every place. */
const TURNS = Array.from({ length: 8 }, (_, way) =>
  Array.from({ length: CELLS }, (_, place) => {
    const r = Math.floor(place / SIZE);
    const c = place % SIZE;
    const down = way & 1 ? SIZE - 1 - r : r;
    const right = way & 2 ? SIZE - 1 - c : c;
    return way & 4 ? right * SIZE + down : down * SIZE + right;
  }),
);

/**
 * The digits that go with these cages under this number. For the same cages each number takes
 * another one of the 576 ways, and cages count as the same when they are only turned or
 * mirrored. So no two numbers up to 576 can make the same puzzle. Null if the cages look the
 * same from two sides, because then there would be two ways to turn them back.
 */
export function digitsFor(cut: readonly number[][], number: number): number[] | null {
  const cageOf = new Array<number>(CELLS).fill(0);
  for (const [k, cells] of cut.entries()) for (const cell of cells) cageOf[cell] = k;
  const codes = TURNS.map((turn) => {
    // The cages are counted in the order they are met, so nothing but their shapes matters.
    const met: number[] = [];
    let code = 0x811c9dc5;
    for (const cell of turn) {
      let k = met.indexOf(cageOf[cell]);
      if (k < 0) k = met.push(cageOf[cell]) - 1;
      code = Math.imul(code ^ k, 0x01000193);
    }
    return code >>> 0;
  });
  const least = Math.min(...codes);
  const way = codes.indexOf(least);
  if (way !== codes.lastIndexOf(least)) return null;
  const all = everyFill();
  const fill = all[(least + number) % all.length];
  const digits = new Array<number>(CELLS).fill(0);
  for (const [place, cell] of TURNS[way].entries()) digits[cell] = fill[place];
  return digits;
}

const known = new Map<number, Int32Array>();

/** Which of the 576 ways make the target of this cage, a bit for each. */
function waysWith(cage: Cage): Int32Array {
  const cells = cage.cells.reduce((mask, cell) => mask | (1 << cell), 0);
  const name = (cells * SIGNS.length + SIGNS.indexOf(cage.sign)) * 512 + cage.target;
  let ways = known.get(name);
  if (!ways) {
    const all = everyFill();
    ways = new Int32Array(Math.ceil(all.length / 32));
    for (const [i, fill] of all.entries()) {
      if (makesTarget(cage, cage.cells.map((cell) => fill[cell]))) ways[i >> 5] |= 1 << (i & 31);
    }
    known.set(name, ways);
  }
  return ways;
}

/** Whether there is only one way to fill the board with these cages. */
export function hasOneSolution(cages: readonly Cage[]): boolean {
  const each = cages.map(waysWith);
  let found = false;
  for (let i = 0; i < each[0].length; i++) {
    let left = -1;
    for (const ways of each) left &= ways[i];
    if (left === 0) continue;
    if (found || (left & (left - 1)) !== 0) return false;
    found = true;
  }
  return found;
}
