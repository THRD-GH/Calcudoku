import { makesTarget } from '../core/cages.ts';
import { bit, linesOf, lowest, popcount } from '../core/lines.ts';
import type { Cage, Puzzle, PuzzleId } from '../core/types.ts';

/** What is on the board: the digit in each cell, 0 for none, and the pencil marks as bits. */
export interface Position {
  values: number[];
  marks: number[];
}

/** What is kept of a puzzle from one visit to the next. */
export interface SavedGame extends Position {
  elapsedMs: number;
  /** Not in games that were kept before there were hints. */
  hints?: number;
  checks?: number;
  savedAt: number;
}

/** How many steps can be taken back. */
const MOST_STEPS = 500;

/** One puzzle being played: what is in its cells, how to take it back, and the time it took. */
export class Game {
  readonly id: PuzzleId;
  readonly puzzle: Puzzle;
  values: number[];
  marks: number[];
  /** Cells that Check has found wrong, until something is changed in them. */
  flagged = new Set<number>();
  /** How many hints were filled in, and how often Check was used. */
  hints = 0;
  checks = 0;
  /** When the stored copy was written that this game goes on from, or has written itself. Null if there is none. */
  savedAt: number | null = null;

  private past: Position[] = [];
  private future: Position[] = [];
  private elapsedMs = 0;
  private runningSince: number | null = null;

  constructor(id: PuzzleId, puzzle: Puzzle, saved: SavedGame | null = null) {
    this.id = id;
    this.puzzle = puzzle;
    this.values = puzzle.solution.map(() => 0);
    this.marks = puzzle.solution.map(() => 0);
    if (saved) this.goOnFrom(saved);
  }

  /**
   * Go on from a stored copy. The game can be open already, and have been played in another
   * tab since. If nothing but the time has changed there, the same steps can be taken back.
   */
  goOnFrom({ values, marks, elapsedMs, hints = 0, checks = 0, savedAt }: SavedGame): void {
    this.elapsedMs = elapsedMs;
    if (this.runningSince !== null) this.runningSince = Date.now();
    this.hints = hints;
    this.checks = checks;
    this.savedAt = savedAt;
    if (`${values}|${marks}` === `${this.values}|${this.marks}`) return;
    this.values = values.slice();
    this.marks = marks.slice();
    this.flagged.clear();
    this.past = [];
    this.future = [];
  }

  // ------------------------------------------------------------------- entries

  private remember(): void {
    this.past.push({ values: this.values.slice(), marks: this.marks.slice() });
    if (this.past.length > MOST_STEPS) this.past.shift();
    this.future = [];
  }

  /**
   * A tap on a digit. A cell holds a set of digits: a single one is its answer, two or
   * more are pencil marks. So a second digit turns an answer into two marks, a tap on a
   * mark takes it out, and the last one left is the answer. There is no mode to be in.
   * Marks in other cells stay as they are, because a tap is easily made by mistake.
   *
   * With `singleMarks` a digit by itself is a mark when it is put into an empty cell. The
   * last one left of several is the answer all the same.
   */
  tapDigit(cell: number, digit: number, singleMarks = false): void {
    this.remember();
    this.flagged.delete(cell);
    const held = this.values[cell] ? bit(this.values[cell]) : this.marks[cell];
    const now = held ^ bit(digit);
    const answer = popcount(now) === 1 && !(singleMarks && held === 0);
    this.values[cell] = answer ? lowest(now) : 0;
    this.marks[cell] = answer ? 0 : now;
  }

  /** This digit is the answer. `tidy` takes it out of the marks of its row and column as well. */
  forceDigit(cell: number, digit: number, tidy = true): void {
    this.remember();
    this.flagged.delete(cell);
    this.values[cell] = digit;
    this.marks[cell] = 0;
    if (!tidy) return;
    for (const peer of linesOf(this.puzzle.size).peers[cell]) this.marks[peer] &= ~bit(digit);
  }

  erase(cell: number): void {
    if (!this.values[cell] && !this.marks[cell]) return;
    this.remember();
    this.flagged.delete(cell);
    this.values[cell] = 0;
    this.marks[cell] = 0;
  }

  /**
   * Marks for every empty cell. A cell that has some keeps those that are still
   * possible, so that nothing the player has crossed out comes back. If none of them
   * is, they were a mistake, and the cell gets what is possible.
   */
  fillMarks(possible: readonly number[]): boolean {
    return this.writeMarks(this.marks.map((held, cell) => (this.values[cell] ? held : held & possible[cell] || possible[cell])));
  }

  /** These marks, and no others, for the empty cells among these. */
  pencil(cells: readonly number[], marks: readonly number[]): boolean {
    const next = this.marks.slice();
    cells.forEach((cell, k) => {
      if (!this.values[cell]) next[cell] = marks[k];
    });
    return this.writeMarks(next);
  }

  private writeMarks(next: number[]): boolean {
    if (next.every((marks, cell) => marks === this.marks[cell])) return false;
    this.remember();
    this.marks = next;
    return true;
  }

  /** From the beginning: an empty board, nothing to take back, and the clock and the counts at 0. */
  restart(): void {
    this.values.fill(0);
    this.marks.fill(0);
    this.flagged.clear();
    this.past = [];
    this.future = [];
    this.elapsedMs = 0;
    this.hints = 0;
    this.checks = 0;
    if (this.runningSince !== null) this.runningSince = Date.now();
  }

  private step(from: Position[], to: Position[]): boolean {
    const other = from.pop();
    if (!other) return false;
    to.push({ values: this.values, marks: this.marks });
    ({ values: this.values, marks: this.marks } = other);
    this.flagged.clear();
    return true;
  }

  undo = (): boolean => this.step(this.past, this.future);
  redo = (): boolean => this.step(this.future, this.past);

  get canUndo(): boolean {
    return this.past.length > 0;
  }

  get canRedo(): boolean {
    return this.future.length > 0;
  }

  // -------------------------------------------------------------- how it stands

  wrongCells(): number[] {
    return this.cells((value, cell) => value !== 0 && value !== this.puzzle.solution[cell]);
  }

  /** The full cages whose digits do not make their number. */
  missedCages(): Cage[] {
    return this.puzzle.cages.filter((cage) => {
      const digits = cage.cells.map((cell) => this.values[cell]);
      return digits.every(Boolean) && !makesTarget(cage, digits);
    });
  }

  /**
   * The digits that break a rule: twice in a row or column, or in a full cage that does not
   * make its number. The board alone shows that, so it gives nothing of the solution away.
   */
  clashes(): number[] {
    const { peers } = linesOf(this.puzzle.size);
    const missed = this.missedCages().flatMap(({ cells }) => cells);
    return this.cells((value, cell) => value !== 0 && (missed.includes(cell) || peers[cell].some((peer) => this.values[peer] === value)));
  }

  emptyCells(): number[] {
    return this.cells((value) => value === 0);
  }

  private cells(test: (value: number, cell: number) => boolean): number[] {
    return this.values.flatMap((value, cell) => (test(value, cell) ? [cell] : []));
  }

  get solved(): boolean {
    return this.values.every((value, cell) => value === this.puzzle.solution[cell]);
  }

  /** Opened and looked at, nothing more. */
  get untouched(): boolean {
    return !this.values.some(Boolean) && !this.marks.some(Boolean);
  }

  // --------------------------------------------------------------------- clock

  start(): void {
    this.runningSince ??= Date.now();
  }

  pause(): void {
    this.elapsedMs = this.time;
    this.runningSince = null;
  }

  /** The time spent on the puzzle, in milliseconds. */
  get time(): number {
    return this.elapsedMs + (this.runningSince === null ? 0 : Date.now() - this.runningSince);
  }

  toSave(now = Date.now()): SavedGame {
    return { values: this.values, marks: this.marks, elapsedMs: this.time, hints: this.hints, checks: this.checks, savedAt: now };
  }
}
