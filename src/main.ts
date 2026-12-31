/**
 * A simple board to play the puzzles on, so that the belts can be judged before
 * the game around them is built. The game's own pages take the place of this file.
 */
import './style.css';
import { bit, linesOf } from './core/lines.ts';
import { POOL_SIZE, puzzleFor } from './core/puzzles.ts';
import { LEVELS, SIZES, SIZE_LABELS, displayPuzzleId, formatPuzzleId, isSize } from './core/types.ts';
import type { Level, Puzzle, PuzzleId, Size } from './core/types.ts';
import { clear, el, formatTime } from './kit/dom.ts';
import { digitKey } from './kit/keys.ts';
import { read, write } from './kit/stored.ts';
import { bindTap, screenChanged } from './kit/taps.ts';
import { Board } from './ui/board.ts';

const BELTS = ['White', 'Yellow', 'Green', 'Blue', 'Brown', 'Black'];

interface Saved {
  values: number[];
  marks: number[];
  ms: number;
}

const LAST = 'kc:v1:test:last';
const keyOf = (id: PuzzleId): string => `kc:v1:test:${formatPuzzleId(id)}`;

let id: PuzzleId;
let puzzle: Puzzle;
let board: Board;
let values: number[] = [];
let marks: number[] = [];
let undo: { values: number[]; marks: number[] }[] = [];
let selected = 0;
let marking = false;
let wrong = new Set<number>();
let ms = 0;
let solved = false;

const root = document.getElementById('app')!;
const name = el('b', { class: 'name' });
const clock = el('span', { class: 'clock' });
const words = el('p', { class: 'words', role: 'status' });
const sizes = el('div', { class: 'sizes', role: 'group', 'aria-label': 'Board' });
const belts = el('div', { class: 'belts', role: 'group', 'aria-label': 'Belt' });
const place = el('div', { class: 'place' });
const digits = el('div', { class: 'digits' });
const markKey = el('button', { type: 'button', class: 'key aid', 'aria-pressed': 'false' }, 'Marks');
const back = el('button', { type: 'button', class: 'key', 'aria-label': 'Previous puzzle' }, '‹');
const next = el('button', { type: 'button', class: 'key', 'aria-label': 'Next puzzle' }, '›');

function save(): void {
  write(keyOf(id), { values, marks, ms } satisfies Saved);
  write(LAST, id);
}

function paint(): void {
  board.paint({ values, marks, selected, wrong });
  clock.textContent = formatTime(ms);
}

function open(to: PuzzleId): void {
  id = to;
  puzzle = puzzleFor(id);
  const saved = read<Saved | null>(keyOf(id), null);
  values = saved?.values ?? puzzle.solution.map(() => 0);
  marks = saved?.marks ?? puzzle.solution.map(() => 0);
  ms = saved?.ms ?? 0;
  solved = values.every((value, cell) => value === puzzle.solution[cell]);
  undo = [];
  wrong = new Set();
  selected = 0;
  board = new Board(puzzle);
  bindTap(board.node, { onTap: pick, tapOnDown: true, forgiveDrift: true, quick: true }, (node) => board.cellAt(node));
  clear(place);
  place.append(board.node);
  clear(digits);
  digits.style.setProperty('--n', String(id.size));
  for (let digit = 1; digit <= id.size; digit++) {
    digits.append(el('button', { type: 'button', class: 'key digit', 'data-digit': digit }, String(digit)));
  }
  name.textContent = `${displayPuzzleId(id)}  ${'★'.repeat(id.level)}${'☆'.repeat(6 - id.level)}`;
  sizes.querySelectorAll<HTMLElement>('button').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.size) === id.size)));
  belts.querySelectorAll<HTMLElement>('button').forEach((b) => b.setAttribute('aria-pressed', String(Number(b.dataset.level) === id.level)));
  (back as HTMLButtonElement).disabled = id.number <= 1;
  (next as HTMLButtonElement).disabled = id.number >= POOL_SIZE;
  words.textContent = solved ? `Solved in ${formatTime(ms)}.` : '';
  write(LAST, id);
  paint();
}

function pick(cell: number): void {
  if (cell < 0) return;
  selected = cell;
  paint();
  board.focus(cell);
}

function change(act: () => void): void {
  if (solved) return;
  undo.push({ values: [...values], marks: [...marks] });
  act();
  wrong = new Set();
  words.textContent = '';
  if (values.every((value) => value !== 0)) {
    if (values.every((value, cell) => value === puzzle.solution[cell])) {
      solved = true;
      words.textContent = `Solved in ${formatTime(ms)}.`;
    } else {
      words.textContent = 'The board is full, but something is not right yet.';
    }
  }
  save();
  paint();
}

function enter(digit: number, asMark: boolean): void {
  if (digit > id.size) return;
  if (asMark) {
    if (values[selected] === 0) change(() => (marks[selected] ^= bit(digit)));
    return;
  }
  change(() => {
    values[selected] = values[selected] === digit ? 0 : digit;
    // A digit that is placed cannot be anywhere else in its row and column.
    if (values[selected]) for (const peer of linesOf(id.size).peers[selected]) marks[peer] &= ~bit(digit);
  });
}

const erase = (): void => {
  if (values[selected] || marks[selected]) {
    change(() => {
      if (values[selected]) values[selected] = 0;
      else marks[selected] = 0;
    });
  }
};

function stepBack(): void {
  const before = undo.pop();
  if (!before || solved) return;
  ({ values, marks } = before);
  wrong = new Set();
  words.textContent = '';
  save();
  paint();
}

function check(): void {
  wrong = new Set(values.flatMap((value, cell) => (value && value !== puzzle.solution[cell] ? [cell] : [])));
  words.textContent = wrong.size ? `${wrong.size === 1 ? 'One digit is' : `${wrong.size} digits are`} not right.` : 'No mistakes so far.';
  paint();
}

function setMarking(on: boolean): void {
  marking = on;
  markKey.setAttribute('aria-pressed', String(on));
}

const again = (): void => {
  if (solved || undo.length || values.some(Boolean)) {
    values = puzzle.solution.map(() => 0);
    marks = puzzle.solution.map(() => 0);
    ms = 0;
    save();
    open(id);
  }
};

const show = (to: PuzzleId): void => {
  screenChanged();
  open(to);
};

for (const size of SIZES) {
  const button = el('button', { type: 'button', class: 'size', 'data-size': size }, el('b', { text: SIZE_LABELS[size] }), el('span', { text: `${size}×${size}` }));
  button.addEventListener('click', () => show({ size, level: id.level, number: 1 }));
  sizes.append(button);
}
LEVELS.forEach((level, i) => {
  const button = el('button', { type: 'button', class: 'belt', 'data-level': level }, el('i', { class: `dye b${level}` }), el('span', { text: BELTS[i] }));
  button.addEventListener('click', () => show({ size: id.size, level, number: 1 }));
  belts.append(button);
});
back.addEventListener('click', () => show({ ...id, number: id.number - 1 }));
next.addEventListener('click', () => show({ ...id, number: id.number + 1 }));
bindTap(digits, { onTap: (digit) => enter(digit, marking), quick: true }, (node) =>
  Number(node.closest<HTMLElement>('[data-digit]')?.dataset.digit ?? -1),
);

const tool = (text: string, act: () => void): HTMLElement => {
  const key = el('button', { type: 'button', class: 'key' }, text);
  bindTap(key, { onTap: act, quick: true });
  return key;
};
bindTap(markKey, { onTap: () => setMarking(!marking), quick: true });

root.append(
  el('header', {}, el('b', { class: 'brand', text: 'CALCUDOKU' }), el('span', { class: 'note', text: 'Test board' })),
  sizes,
  belts,
  el('div', { class: 'bar' }, back, name, clock, next),
  place,
  digits,
  el('div', { class: 'tools' }, markKey, tool('Erase', erase), tool('Undo', stepBack), tool('Check', check), tool('Restart', again)),
  words,
  el('p', {
    class: 'rules',
    text: 'Each row and each column holds every digit once. The digits in a cage make its number with its sign. With − and ÷ the order does not matter, and a digit may come twice in a cage that turns a corner.',
  }),
);

document.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.metaKey) {
    if (e.key === 'z') {
      e.preventDefault();
      stepBack();
    }
    return;
  }
  const key = digitKey(e);
  const { size } = id;
  const moves: Record<string, number> = { ArrowUp: -size, ArrowDown: size, ArrowLeft: -1, ArrowRight: 1 };
  if (key) {
    e.preventDefault();
    enter(key.digit, marking !== key.shift);
  } else if (e.key in moves) {
    e.preventDefault();
    const to = selected + moves[e.key];
    const sameRow = Math.floor(to / size) === Math.floor(selected / size);
    if (to >= 0 && to < size * size && (Math.abs(moves[e.key]) === size || sameRow)) pick(to);
  } else if (e.key === 'Backspace' || e.key === 'Delete') {
    e.preventDefault();
    erase();
  } else if (e.key === 'm') {
    setMarking(!marking);
  }
});

let before = performance.now();
setInterval(() => {
  const now = performance.now();
  // It starts with the first digit or mark. A tab in the background, or a
  // machine asleep, is not time spent on the puzzle.
  const begun = ms > 0 || undo.length > 0;
  if (begun && !solved && !document.hidden && now - before < 3000) ms += now - before;
  before = now;
  clock.textContent = formatTime(ms);
}, 1000);
addEventListener('pagehide', save);

const last = read<PuzzleId | null>(LAST, null);
open(
  last && isSize(last.size) && LEVELS.includes(last.level) && last.number >= 1 && last.number <= POOL_SIZE
    ? { size: last.size as Size, level: last.level as Level, number: last.number }
    : { size: 4, level: 1, number: 1 },
);
