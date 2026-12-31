/** Digits are kept as bits throughout: bit 0 is a 1, bit 6 is a 7. */
export const bit = (digit: number): number => 1 << (digit - 1);

export const allDigits = (size: number): number => (1 << size) - 1;

export function popcount(mask: number): number {
  let n = 0;
  for (let left = mask; left; left &= left - 1) n++;
  return n;
}

export const lowest = (mask: number): number => 32 - Math.clz32(mask & -mask);

/** The digits in a mask, smallest first. */
export function digitsOf(mask: number): number[] {
  const out: number[] = [];
  for (let left = mask; left; left &= left - 1) out.push(lowest(left));
  return out;
}

export const isOne = (mask: number): boolean => mask !== 0 && (mask & (mask - 1)) === 0;

export interface Lines {
  /** The rows from the top, then the columns from the left, each as its cells. */
  lines: number[][];
  row: number[];
  col: number[];
  /** The other cells in the row and the column of each cell. */
  peers: number[][];
  /** The cells above, below, left and right of each cell. */
  beside: number[][];
}

const made = new Map<number, Lines>();

export function linesOf(size: number): Lines {
  const known = made.get(size);
  if (known) return known;
  const along = Array.from({ length: size }, (_, i) => i);
  const cells = Array.from({ length: size * size }, (_, i) => i);
  const row = cells.map((cell) => Math.floor(cell / size));
  const col = cells.map((cell) => cell % size);
  const lines = [
    ...along.map((r) => along.map((c) => r * size + c)),
    ...along.map((c) => along.map((r) => r * size + c)),
  ];
  const peers = cells.map((cell) => cells.filter((o) => o !== cell && (row[o] === row[cell] || col[o] === col[cell])));
  const beside = cells.map((cell) => peers[cell].filter((o) => Math.abs(row[o] - row[cell]) + Math.abs(col[o] - col[cell]) === 1));
  const out = { lines, row, col, peers, beside };
  made.set(size, out);
  return out;
}
