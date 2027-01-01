/**
 * Draws the four app icons into public/icons/, by hand and only when the drawing changes:
 *
 *   node tools/make-icons.ts
 *
 * How a picture is drawn and written is the kit's. What is on it is ours: a board in small, as
 * on the main page, with its cages in their colours and the target of one of them.
 */
import { writeAppIcons } from './kit/app-icons.ts';
import type { Canvas, Colour, Strokes } from './kit/app-icons.ts';

const PAPER: Colour = [255, 253, 250, 255];
const INK: Colour = [23, 39, 61, 255];
const COLOURS: Record<string, Colour> = { gold: [220, 182, 92, 255], blue: [57, 121, 168, 255], coral: [240, 105, 81, 255] };

/** Three cages of three cells. In the first one 1, 2 and 3 make the 6. */
const BOARD = [
  ['gold', 'gold', 'blue'],
  ['gold', 'coral', 'blue'],
  ['coral', 'coral', 'blue'],
];

const SIX: Strokes = [[[0.72, 0.05], [0.4, 0.2], [0.2, 0.5], [0.16, 0.74], [0.34, 0.94], [0.64, 0.94], [0.82, 0.74], [0.68, 0.52], [0.4, 0.5], [0.2, 0.64]]];
const TIMES: Strokes = [[[0, 0], [1, 1]], [[1, 0], [0, 1]]];

/** Three cells across. With more of them nothing could be told apart in a task bar, where an icon has 48 pixels. */
function board(canvas: Canvas, side: number, margin: number): void {
  // Whole points, so that no line is a hair longer than the next.
  const cell = Math.round((side - margin * 2) / BOARD.length);
  const heavy = 2 * Math.round(cell / 16);
  const at = (n: number): number => Math.round(margin) + n * cell;
  /** A wall has the middle of its thickness on the edge of the cell, and goes round the corner at both ends. */
  const wall = (x: number, y: number, w: number, h: number): void => canvas.rect(x - heavy / 2, y - heavy / 2, w + heavy, h + heavy, INK);

  BOARD.forEach((row, r) => row.forEach((cage, c) => canvas.rect(at(c), at(r), cell, cell, COLOURS[cage])));
  BOARD.forEach((row, r) =>
    row.forEach((cage, c) => {
      if (c + 1 < row.length && row[c + 1] !== cage) wall(at(c + 1), at(r), 0, cell);
      if (r + 1 < BOARD.length && BOARD[r + 1][c] !== cage) wall(at(c), at(r + 1), cell, 0);
    }),
  );
  canvas.frame(at(0), at(0), BOARD.length * cell, heavy, INK);

  const high = cell * 0.56;
  const wide = high * 0.55;
  const from = at(0) + cell * 0.22;
  canvas.strokes(SIX, from, from, wide, high, cell / 8, INK);
  canvas.strokes(TIMES, from + wide * 1.55, from + high * 0.36, wide * 0.88, wide * 0.88, cell / 8.5, INK);
}

writeAppIcons({ background: PAPER, draw: board });
