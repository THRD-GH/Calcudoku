import { setOf, waysToFill } from './cages.ts';
import { allDigits, bit, digitsOf, isOne, linesOf, popcount } from './lines.ts';
import type { Lines } from './lines.ts';
import type { Cage, Level } from './types.ts';

/**
 * Solves a board as a person does: always the easiest deduction there is, one
 * after the other, and never a guess. The kind of deduction a board cannot do
 * without is its belt, so the order of this list is the ladder of the game.
 *
 * Every deduction only strikes digits that cannot be right. A board that is
 * solved this way therefore has exactly one solution, and no search is needed
 * to prove it.
 */
export const TOOLS = [
  // White: only one set of digits fits a cage, or a digit has one place left.
  'one set',
  'only place',
  // Yellow: a cage with several possible sets, up to eight.
  'few sets',
  'several sets',
  // Green: adding or multiplying up a whole row or column.
  'line sum',
  'line product',
  // Blue: a cage that rules digits out of the rest of its row or column.
  'cage in line',
  // Brown: pairs and triples in a row or column.
  'pair',
  'triple',
  // Black: two rows or columns worked together.
  'two lines',
  'two-line sum',
  'two-line product',
] as const;

export type Tool = (typeof TOOLS)[number];

export const BELT_OF: Record<Tool, Level> = {
  'one set': 1,
  'only place': 1,
  'few sets': 2,
  'several sets': 2,
  'line sum': 3,
  'line product': 3,
  'cage in line': 4,
  pair: 5,
  triple: 5,
  'two lines': 6,
  'two-line sum': 6,
  'two-line product': 6,
};

/** One deduction: what it was read from, and what it strikes. */
export interface Step {
  tool: Tool;
  /** Places in the list of cages. */
  cages: number[];
  /** Places in the list of lines: the rows first, then the columns. */
  lines: number[];
  /** The cells the deduction speaks of. */
  cells: number[];
  /** The digits it speaks of, as bits. */
  digits: number;
  struck: [cell: number, digits: number][];
}

/** More than this many sets in one cage is more than a person keeps in mind. */
const MOST_SETS = 8;
/**
 * How many open cells may be left when a line is added or multiplied up. With
 * two, a person sees a small sum or a difference. With three, some of them
 * outside the line, it is bookkeeping.
 */
const MOST_OPEN = 2;

/** Where a cage has two cells or more in one line: the line, and which of the cage's cells. */
interface Span {
  line: number;
  at: number[];
}

export class Solver {
  readonly size: number;
  readonly cages: readonly Cage[];
  /** The digits still open in each cell, as bits. One bit is a settled cell. */
  readonly marks: number[];
  /** A cell with nothing left, which only a wrong digit on the board can bring about. */
  broken = false;

  private readonly geometry: Lines;
  private readonly all: number;
  private readonly cageOf: number[];
  private readonly cagesIn: number[][];
  private readonly spans: Span[][];
  /** For each cage: the ways to fill it that the marks allow, with what they leave each cell. */
  private readonly ways: number[][][];
  private readonly keep: number[][];
  private readonly sets: number[];
  private readonly stale: boolean[];

  constructor(size: number, cages: readonly Cage[], marks?: readonly number[]) {
    this.size = size;
    this.cages = cages;
    this.geometry = linesOf(size);
    this.all = allDigits(size);
    this.marks = new Array<number>(size * size).fill(this.all);
    this.cageOf = new Array<number>(size * size).fill(-1);
    cages.forEach((cage, k) => cage.cells.forEach((cell) => (this.cageOf[cell] = k)));
    this.cagesIn = this.geometry.lines.map((line) => [...new Set(line.map((cell) => this.cageOf[cell]))]);
    this.spans = cages.map(({ cells }) => {
      const spans: Span[] = [];
      for (const which of [this.geometry.row, this.geometry.col]) {
        const offset = which === this.geometry.row ? 0 : size;
        for (const i of new Set(cells.map((cell) => which[cell]))) {
          const at = cells.map((cell, j) => (which[cell] === i ? j : -1)).filter((j) => j >= 0);
          if (at.length > 1) spans.push({ line: offset + i, at });
        }
      }
      return spans;
    });
    this.ways = cages.map((cage) => waysToFill(size, cage));
    this.keep = cages.map((cage) => cage.cells.map(() => this.all));
    this.sets = cages.map(() => 0);
    this.stale = cages.map(() => true);
    if (marks) marks.forEach((mask, cell) => this.strike(cell, this.all & ~mask));
  }

  get solved(): boolean {
    return this.marks.every(isOne);
  }

  /** The easiest deduction there is, already carried out. Null if there is none up to this belt. */
  next(upTo: Level = 6): Step | null {
    const lines = this.geometry.lines.length;
    let step = this.cage('one set', 1, 1) ?? this.onlyPlace();
    if (step || upTo < 2) return step;
    step = this.cage('few sets', 2, 3) ?? this.cage('several sets', 4, MOST_SETS);
    if (step || upTo < 3) return step;
    for (const times of [false, true]) {
      for (let l = 0; l < lines; l++) {
        step = this.total(times ? 'line product' : 'line sum', [l], times);
        if (step) return step;
      }
    }
    if (upTo < 4) return null;
    step = this.cageInLine();
    if (step || upTo < 5) return step;
    step = this.group('pair', 2) ?? this.group('triple', 3);
    if (step || upTo < 6) return step;
    step = this.twoLines();
    if (step) return step;
    for (const times of [false, true]) {
      for (let l = 0; l < lines; l++) {
        if ((l + 1) % this.size === 0) continue;
        step = this.total(times ? 'two-line product' : 'two-line sum', [l, l + 1], times);
        if (step) return step;
      }
    }
    return null;
  }

  /** Strikes digits from a cell. A cell left with one digit takes it from its row and column. */
  strike(cell: number, digits: number): void {
    const before = this.marks[cell];
    const after = before & ~digits;
    if (after === before) return;
    this.marks[cell] = after;
    if (this.cageOf[cell] >= 0) this.stale[this.cageOf[cell]] = true;
    if (after === 0) this.broken = true;
    else if (isOne(after)) for (const peer of this.geometry.peers[cell]) this.strike(peer, after);
  }

  private take(step: Step): Step {
    for (const [cell, digits] of step.struck) this.strike(cell, digits);
    return step;
  }

  /** Goes through the ways to fill a cage again if a mark in it has changed. */
  private look(k: number): void {
    if (!this.stale[k]) return;
    this.stale[k] = false;
    const { cells } = this.cages[k];
    const { marks } = this;
    const open: number[][] = [];
    const keep = cells.map(() => 0);
    const seen: number[] = [];
    for (const way of this.ways[k]) {
      let fits = true;
      for (let j = 0; j < cells.length && fits; j++) fits = (marks[cells[j]] & bit(way[j])) !== 0;
      if (!fits) continue;
      open.push(way);
      for (let j = 0; j < cells.length; j++) keep[j] |= bit(way[j]);
      if (seen.length <= MOST_SETS) {
        const set = setOf(way);
        if (!seen.includes(set)) seen.push(set);
      }
    }
    this.ways[k] = open;
    this.keep[k] = keep;
    this.sets[k] = seen.length;
    if (open.length === 0) this.broken = true;
  }

  /** A cage with this many sets of digits left, and something in it that none of them needs. */
  private cage(tool: Tool, from: number, to: number): Step | null {
    for (let k = 0; k < this.cages.length; k++) {
      this.look(k);
      if (this.sets[k] < from || this.sets[k] > to) continue;
      const { cells } = this.cages[k];
      const keep = this.keep[k];
      const struck: [number, number][] = [];
      for (let j = 0; j < cells.length; j++) {
        const gone = this.marks[cells[j]] & ~keep[j];
        if (gone) struck.push([cells[j], gone]);
      }
      if (struck.length === 0) continue;
      const digits = keep.reduce((a, b) => a | b, 0);
      return this.take({ tool, cages: [k], lines: [], cells, digits, struck });
    }
    return null;
  }

  private onlyPlace(): Step | null {
    const { lines } = this.geometry;
    for (let l = 0; l < lines.length; l++) {
      let once = 0;
      let twice = 0;
      for (const cell of lines[l]) {
        twice |= once & this.marks[cell];
        once |= this.marks[cell];
      }
      for (const cell of lines[l]) {
        const only = this.marks[cell] & ~twice;
        if (!isOne(only) || only === this.marks[cell]) continue;
        const struck: [number, number][] = [[cell, this.marks[cell] & ~only]];
        return this.take({ tool: 'only place', cages: [], lines: [l], cells: [cell], digits: only, struck });
      }
    }
    return null;
  }

  /** The sum or product of a cage's digits, if every way that is open makes the same. */
  private fixedTotal(k: number, times: boolean): number | null {
    this.look(k);
    let same: number | null = null;
    for (const way of this.ways[k]) {
      const total = way.reduce((a, b) => (times ? a * b : a + b), times ? 1 : 0);
      if (same !== null && same !== total) return null;
      same = total;
    }
    return same;
  }

  /**
   * A line holds each digit once, so what it adds up to is known, and what it
   * multiplies up to as well. Take away the cages that are known, and what is
   * left has to come from the few cells that are still open. The same goes for
   * two lines side by side, with cages that lie across both.
   */
  private total(tool: Tool, group: number[], times: boolean): Step | null {
    const { lines } = this.geometry;
    const { marks } = this;
    const inside = new Set(group.flatMap((l) => lines[l]));
    const touching = group.length === 1 ? this.cagesIn[group[0]] : [...new Set(group.flatMap((l) => this.cagesIn[l]))];
    const inner: number[] = [];
    const outer: number[] = [];
    const used: number[] = [];
    const join = (a: number, b: number): number => (times ? a * b : a + b);
    // inner cells and `here` come to the same as outer cells and `there`.
    let here = times ? 1 : 0;
    let there = group.reduce((whole) => {
      let line = times ? 1 : 0;
      for (let digit = 1; digit <= this.size; digit++) line = join(line, digit);
      return join(whole, line);
    }, times ? 1 : 0);
    for (const k of touching) {
      const { cells, sign, target } = this.cages[k];
      const openIn = cells.filter((cell) => inside.has(cell) && !isOne(marks[cell]));
      const out = cells.filter((cell) => !inside.has(cell));
      const openOut = out.filter((cell) => !isOne(marks[cell]));
      if (openIn.length > 0) {
        const fixed = out.length === 0 ? this.fixedTotal(k, times) : null;
        if (fixed !== null) {
          here = join(here, fixed);
          used.push(k);
          continue;
        }
        if (sign === (times ? '×' : '+') && openOut.length < openIn.length) {
          here = join(here, target);
          for (const cell of out) if (isOne(marks[cell])) there = join(there, digitsOf(marks[cell])[0]);
          outer.push(...openOut);
          used.push(k);
          continue;
        }
      }
      for (const cell of cells) if (inside.has(cell) && isOne(marks[cell])) here = join(here, digitsOf(marks[cell])[0]);
      inner.push(...openIn);
    }
    const cells = [...inner, ...outer];
    if (cells.length === 0 || cells.length > MOST_OPEN) return null;

    const { row, col } = this.geometry;
    const cagesHere = [...new Set(cells.map((cell) => this.cageOf[cell]))];
    const keep = cells.map(() => 0);
    const now: number[] = [];
    const go = (at: number, left: number, right: number): void => {
      if (at === cells.length) {
        if (left !== right) return;
        // Two of these cells may share a cage, which then has its say as well.
        for (const k of cagesHere) {
          const own = this.cages[k].cells.map((cell) => cells.indexOf(cell));
          if (own.filter((j) => j >= 0).length < 2) continue;
          this.look(k);
          if (!this.ways[k].some((way) => own.every((j, i) => j < 0 || way[i] === now[j]))) return;
        }
        now.forEach((digit, j) => (keep[j] |= bit(digit)));
        return;
      }
      for (const digit of digitsOf(marks[cells[at]])) {
        const clash = now.some(
          (other, j) => other === digit && (row[cells[j]] === row[cells[at]] || col[cells[j]] === col[cells[at]]),
        );
        if (clash) continue;
        now.push(digit);
        if (at < inner.length) go(at + 1, join(left, digit), right);
        else go(at + 1, left, join(right, digit));
        now.pop();
      }
    };
    go(0, here, there);
    const struck: [number, number][] = [];
    cells.forEach((cell, j) => {
      const gone = marks[cell] & ~keep[j];
      if (gone) struck.push([cell, gone]);
    });
    if (struck.length === 0) return null;
    const digits = keep.reduce((a, b) => a | b, 0);
    return this.take({ tool, cages: used, lines: group, cells, digits, struck });
  }

  /** A digit that a cage has in one line whichever way it is filled is gone for the rest of that line. */
  private cageInLine(): Step | null {
    for (let k = 0; k < this.cages.length; k++) {
      this.look(k);
      const { cells } = this.cages[k];
      for (const { line, at } of this.spans[k]) {
        let always = this.all;
        for (const way of this.ways[k]) {
          let here = 0;
          for (const j of at) here |= bit(way[j]);
          always &= here;
          if (always === 0) break;
        }
        if (always === 0) continue;
        const struck: [number, number][] = [];
        for (const cell of this.geometry.lines[line]) {
          if (this.marks[cell] & always && !cells.includes(cell)) struck.push([cell, this.marks[cell] & always]);
        }
        if (struck.length === 0) continue;
        const own = at.map((j) => cells[j]);
        return this.take({ tool: 'cage in line', cages: [k], lines: [line], cells: own, digits: always, struck });
      }
    }
    return null;
  }

  /**
   * So many cells of a line with only as many digits between them: those
   * digits are theirs. Seen from the other cells it is so many digits with
   * only as many places, and the smaller of the two is what a person looks for.
   */
  private group(tool: Tool, count: number): Step | null {
    const { lines } = this.geometry;
    for (let l = 0; l < lines.length; l++) {
      const open = lines[l].filter((cell) => !isOne(this.marks[cell]));
      if (open.length < count * 2) continue;
      for (let pick = 1; pick < 1 << open.length; pick++) {
        const many = popcount(pick);
        if (many !== count && many !== open.length - count) continue;
        let union = 0;
        for (let j = 0; j < open.length; j++) if (pick & (1 << j)) union |= this.marks[open[j]];
        if (popcount(union) !== many) continue;
        const struck: [number, number][] = [];
        open.forEach((cell, j) => {
          if (!(pick & (1 << j)) && this.marks[cell] & union) struck.push([cell, this.marks[cell] & union]);
        });
        if (struck.length === 0) continue;
        const naked = many === count;
        const cells = open.filter((_, j) => ((pick & (1 << j)) !== 0) === naked);
        const rest = open.reduce((mask, cell) => mask | this.marks[cell], 0) & ~union;
        return this.take({ tool, cages: [], lines: [l], cells, digits: naked ? union : rest, struck });
      }
    }
    return null;
  }

  /** A digit that has the same two places in two rows is in those two columns, and the other way round. */
  private twoLines(): Step | null {
    const { size, marks } = this;
    const { lines } = this.geometry;
    for (const across of [0, size]) {
      const other = size - across;
      for (let digit = 1; digit <= size; digit++) {
        const places = lines
          .slice(across, across + size)
          .map((line) => line.reduce((mask, cell, j) => (marks[cell] & bit(digit) ? mask | (1 << j) : mask), 0));
        for (let a = 0; a < size; a++) {
          if (popcount(places[a]) !== 2) continue;
          for (let b = a + 1; b < size; b++) {
            if (places[b] !== places[a]) continue;
            const struck: [number, number][] = [];
            const crossing = digitsOf(places[a]).map((j) => other + j - 1);
            for (const l of crossing) {
              lines[l].forEach((cell, i) => {
                if (i !== a && i !== b && marks[cell] & bit(digit)) struck.push([cell, bit(digit)]);
              });
            }
            if (struck.length === 0) continue;
            const cells = crossing.flatMap((l) => [lines[l][a], lines[l][b]]);
            return this.take({ tool: 'two lines', cages: [], lines: [across + a, across + b], cells, digits: bit(digit), struck });
          }
        }
      }
    }
    return null;
  }
}

export interface Rating {
  solved: boolean;
  /** The belt of the hardest deduction it took. */
  level: Level;
  /** How many deductions it took. */
  steps: number;
  used: Map<Tool, number>;
}

/** Works through a board from the start. `upTo` stops at a belt the caller does not want to go beyond. */
export function rate(size: number, cages: readonly Cage[], upTo: Level = 6): Rating {
  const solver = new Solver(size, cages);
  const used = new Map<Tool, number>();
  let level: Level = 1;
  let steps = 0;
  while (!solver.solved) {
    const step = solver.next(upTo);
    if (!step) break;
    steps++;
    used.set(step.tool, (used.get(step.tool) ?? 0) + 1);
    if (BELT_OF[step.tool] > level) level = BELT_OF[step.tool];
  }
  return { solved: solver.solved, level, steps, used };
}
