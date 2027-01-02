/**
 * What the help says, and the boards it shows. There is no page in here, so that a test can
 * hold the words against the game.
 */
import { bit } from '../core/lines.ts';
import { MOST_PUZZLES, SIZES, SIZE_INITIALS, SIZE_LABELS, displayPuzzleId } from '../core/types.ts';
import type { Level, Puzzle, PuzzleId, Size } from '../core/types.ts';
import type { Position } from '../game/state.ts';
import { MOST_UNFINISHED, POOL_SIZES } from '../game/storage.ts';
import { list, many } from '../kit/words.ts';
import { BELTS } from './belt.ts';
import { grouped, together } from './hint-text.ts';
import type { TOOLS } from './tools.ts';

const [smallest, largest] = [SIZES[0], SIZES[SIZES.length - 1]];
const beltOf = ({ level }: PuzzleId): string => BELTS[level].name.toLowerCase();

// ----------------------------------------------------------------- how to play

export const RULES = [
  `Every row and every column has each digit once. On a ${smallest}×${smallest} board the digits are 1 to ${smallest}, on a ${largest}×${largest} board 1 to ${largest}.`,
  'The heavy lines show the cages. The digits of a cage have to make the number in its corner, with the sign beside it.',
];

/** A cage for each sign, filled in, and its sum in full. */
export const CAGES = [
  { target: '6+', digits: [1, 2, 3], sum: '1 + 2 + 3 = 6' },
  { target: '3−', digits: [1, 4], sum: '4 − 1 = 3' },
  { target: '12×', digits: [3, 4], sum: '3 × 4 = 12' },
  { target: '2÷', digits: [4, 2], sum: '4 ÷ 2 = 2' },
];

export const MORE_RULES = [
  '− and ÷ only come in cages of two cells. The larger digit can be in either of them.',
  'A digit may come twice in a cage, but not in the same row or column.',
  'Every puzzle has one solution, and you never need to guess.',
];

/** A puzzle of the game, as its number makes it. */
export const EXAMPLE: Puzzle = {
  size: 4,
  level: 1,
  number: 125,
  solution: [2, 3, 4, 1, 1, 2, 3, 4, 3, 4, 1, 2, 4, 1, 2, 3],
  cages: [
    { cells: [0, 4], sign: '×', target: 2 },
    { cells: [1, 2], sign: '+', target: 7 },
    { cells: [3, 7], sign: '÷', target: 4 },
    { cells: [5, 6], sign: '+', target: 5 },
    { cells: [8, 12], sign: '−', target: 1 },
    { cells: [9, 10, 13], sign: '×', target: 4 },
    { cells: [11, 14, 15], sign: '×', target: 12 },
  ],
};

export const ABOUT_EXAMPLE = `Puzzle ${displayPuzzleId(EXAMPLE)}, a ${beltOf(EXAMPLE)} on the ${SIZE_LABELS[EXAMPLE.size]} board.`;

/** The board of the example at one moment. */
export interface Picture {
  /** Cell by cell: its digit, its marks, or a dot if it is empty. */
  cells: string;
  /** The cells the words are about. */
  look: number[];
  says: string;
}

export const STEPS: Picture[] = [
  {
    cells: '12 34 34 14  12 . . 14  . . . .  . . . .',
    look: [0, 1, 2, 3, 4, 7],
    says: 'Start with cages where only one set of digits fits. Here 2× is 1 and 2, 7+ is 3 and 4, and 4÷ is 1 and 4. The order is still open, so write both, as marks.',
  },
  {
    cells: '2 34 34 1  1 . . 4  . . . .  . . . .',
    look: [0, 3, 4, 7],
    says: 'Only the first cell of the top row can be 2, so the cell under it is 1. Then the 1 of the top row has to be in the last cell, with the 4 under it.',
  },
  {
    cells: '2 3 4 1  1 2 3 4  3 4 1 2  4 1 2 3',
    look: [9, 10, 11, 13, 14, 15],
    says: `Go on like this until the board is full. Two cages here have a digit twice: 4× is ${together('×', [1, 1, 4])}, and 12× is ${together('×', [2, 2, 3])}.`,
  },
];

export function positionOf({ cells }: Picture): Position {
  const held = cells.split(/ +/).map((cell) => [...cell.replace('.', '')].map(Number));
  return {
    values: held.map((digits) => (digits.length === 1 ? digits[0] : 0)),
    marks: held.map((digits) => (digits.length === 1 ? 0 : digits.reduce((all, digit) => all | bit(digit), 0))),
  };
}

// --------------------------------------------------------------- what things do

export const WRITING = [
  'Tap a cell, then a digit. One digit in a cell is its answer.',
  'Tap a second digit and both become marks. Tap a mark again to take it out. The last one left is the answer.',
  'Hold a digit, or tap it twice quickly, to write the answer at once. That also takes it out of the marks in its row and column.',
  'Two settings change this: a single digit can stay a mark, and the marks in the row and column can be left as they are.',
  'Mistakes show when you use Check. In Settings you can have them marked as you go: a digit that is twice in a row or column, and a full cage that misses its number.',
];

export const ABOUT_HOLDS = 'A key with “hold” beside its name has to be held, so that a stray tap does nothing. In Settings you choose which keys these are.';

/** In the order of the keys. */
export const TOOLS_DO: Record<keyof typeof TOOLS, string> = {
  table: 'Lists the sets of digits that still fit the cage you are on, and goes with you from cell to cell. Tap a set to write it into the cage as marks. Hold one to cross it off. A second press on the key puts the table away.',
  marks: 'Writes into the empty cells every digit that can still go there. What you have crossed out stays out.',
  check: 'Underlines the digits that are wrong. Checks are counted.',
  calculator: 'For checking a sum you have done in your head. The number of the cage stands beside the result, with a tick when you have made it.',
  hint: 'Names the next digit and says how to find it. It counts only if you let it fill the digit in. R2C3 in a hint is the cell in row 2 and column 3.',
  pause: 'Stops the time and hides the board.',
  undo: 'Takes back the last thing you did.',
  redo: 'Brings back what Undo has taken back.',
  clear: 'Empties the cell.',
};

export const ON_THE_BAR = 'In the bar at the top, a tap on the time hides it, and the next one brings it back. The moon switches to night, and the sun back to day. The three dots lead to a new puzzle, Restart, Stats, Settings and this help. Restart empties the board and sets the time back to zero. It asks first, as New puzzle does.';

// -------------------------------------------------------------------- the belts

export const ABOUT_BELTS = 'A belt is the hardest step that its puzzles ask for. It is the same on every board, but a larger board takes more steps.';

export const BELTS_ASK: Record<Level, string> = {
  1: 'A cage where only one set of digits fits, or a digit with only one place left in its row or column.',
  2: 'A cage where several sets fit. The digits around it rule some of them out.',
  3: 'Adding or multiplying up a whole row or column. Take away the cages you know, and the rest is in the cells that are left.',
  4: 'A cage that has a digit in one row whichever way it is filled. No other cell of that row can have that digit.',
  5: 'Pairs and triples. If two cells of a row can only be 2 or 5, no other cell of the row can be 2 or 5.',
  6: 'Two rows or two columns at once: both added up together, or a digit that has the same two places in each.',
};

const digitsOn = (size: Size): number[] => Array.from({ length: size }, (_, i) => i + 1);

/** What the digits of a whole row come to. */
export const TOTALS = SIZES.map((size) => ({
  board: `${size}×${size}`,
  added: grouped(digitsOn(size).reduce((a, b) => a + b)),
  multiplied: grouped(digitsOn(size).reduce((a, b) => a * b)),
}));

// ------------------------------------------------------------------- the puzzles

const NAMED: PuzzleId = { size: 6, level: 4, number: 104 };
const [first, most] = [POOL_SIZES[0], POOL_SIZES[POOL_SIZES.length - 1]];

export const PUZZLES = [
  `${displayPuzzleId(NAMED)} is puzzle ${NAMED.number} of the ${beltOf(NAMED)} on the ${SIZE_LABELS[NAMED.size]} board. ${list(SIZES.map((size) => SIZE_INITIALS[size]))} are the boards ${list(SIZES.map((size) => SIZE_LABELS[size]))}, and 1 to 6 the belts from white to black.`,
  'The same name is the same puzzle on every device.',
  `Each belt starts with ${many(first, 'puzzle')} on each board. In Settings you can have up to ${grouped(most)}. ${SIZE_LABELS[smallest]} ends at ${MOST_PUZZLES[smallest]}, so that no puzzle comes twice.`,
  `You can leave a puzzle at any time. A button on the main page takes you back to it. The last ${MOST_UNFINISHED} are kept.`,
  'When a puzzle is solved, tap beside the box to look at the board. “Finished board” on the main page shows it again until you open another puzzle.',
  'The three bars on the main page open Stats: how many you have solved, and your best and average time for each belt on each board. Tap a belt there to see its puzzles, and a puzzle to play it again.',
  'The day streak is how many days in a row you have solved something.',
];

export const ON_YOUR_DEVICE = [
  'Once you have opened the game, you can play it without a connection.',
  'Your puzzles and times are in this browser and nowhere else. “Export data” in Settings saves them as a file. “Import data” reads such a file, here or on another device, and replaces what is there.',
  'In Settings you can put a pattern or a photo of your own behind the game. The photo stays on this device and is not in that file.',
  'While a puzzle is open the screen stays on. You can switch that off in Settings.',
  'A message tells you when there is a new version. The puzzle you are in is kept. “Check for updates” in Settings looks for one at once.',
];

export const KEYBOARD = [
  'The arrow keys move. A digit is written as with a tap, and with Shift it is the answer at once.',
  'Backspace, Delete or 0 empties the cell. M writes the marks, H gives a hint and C checks.',
  'T brings up the table and puts it away. S opens the calculator, and there you can type the sum.',
  'If Hint or Check has to be held, press Shift with its letter.',
  'Z or U takes back, Y or Shift+Z brings back. Escape closes a panel.',
];
