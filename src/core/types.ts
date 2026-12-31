/** Difficulty is a 1..6 star level, the same ladder the other DanDoku games use. */
export type Level = 1 | 2 | 3 | 4 | 5 | 6;

export const LEVELS: Level[] = [1, 2, 3, 4, 5, 6];

/** How many cells a side has, and with that the digits in play: a 5 is five by five, with 1 to 5. */
export const SIZES = [4, 5, 6, 7] as const;

export type Size = (typeof SIZES)[number];

export const isSize = (n: number): n is Size => (SIZES as readonly number[]).includes(n);

export const SIZE_LABELS: Record<Size, string> = { 4: 'Easy', 5: 'Medium', 6: 'Difficult', 7: 'Extreme' };

/** The board in one letter, for the name of a puzzle. */
export const SIZE_INITIALS: Record<Size, string> = { 4: 'E', 5: 'M', 6: 'D', 7: 'X' };

/** The four signs as they stand on the board: a real minus, not a hyphen. */
export const SIGNS = ['+', '−', '×', '÷'] as const;

export type Sign = (typeof SIGNS)[number];

export interface Cage {
  /** Row by row, so the first cell is the one that carries the target. */
  cells: number[];
  sign: Sign;
  target: number;
}

/**
 * Each row and each column holds 1 to `size` once, and the digits of each cage
 * make its target with its sign. Subtraction and division are for cages of two
 * cells, whichever of the two is the larger. A digit may come twice in a cage
 * if the two are not in one row or column.
 */
export interface Puzzle {
  size: Size;
  /** size * size digits, row by row. */
  solution: number[];
  cages: Cage[];
  level: Level;
  number: number;
}

/**
 * How many puzzles a belt can have on each board. A 4×4 board can be filled with digits in
 * only 576 ways, and up to that number it is certain that no puzzle comes twice. The larger
 * boards have more than anybody will ask for.
 */
export const MOST_PUZZLES: Record<Size, number> = { 4: 576, 5: Infinity, 6: Infinity, 7: Infinity };

/** A puzzle's name: its board, its level, and a number within the two. */
export interface PuzzleId {
  size: Size;
  level: Level;
  number: number;
}

/** The form used for storage and links. */
export const formatPuzzleId = (id: PuzzleId): string => `${id.size}-${id.level}-${id.number}`;

const ID_PATTERN = /^(\d{1,2})-([1-6])-(\d+)$/;

export function parsePuzzleId(raw: string): PuzzleId | null {
  const match = ID_PATTERN.exec(raw.trim());
  if (!match) return null;
  const size = Number(match[1]);
  const number = Number(match[3]);
  if (!isSize(size) || number < 1 || number > MOST_PUZZLES[size]) return null;
  return { size, level: Number(match[2]) as Level, number };
}

/** The name a player sees. KCD4-104 is KC for Calcudoku, D for the difficult board, the blue belt, number 104. */
export const displayPuzzleId = (id: PuzzleId): string => `KC${SIZE_INITIALS[id.size]}${id.level}-${id.number}`;
