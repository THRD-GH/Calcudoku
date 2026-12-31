import { BELT_OF, TOOLS, rulesOf } from './ladder.ts';
import type { CageTool, Rule, Tool } from './ladder.ts';
import { allDigits, bit, digitsOf, isOne, linesOf, popcount } from './lines.ts';
import type { Lines } from './lines.ts';
import type { Cage, Level } from './types.ts';

/** One deduction, and what it strikes. */
export interface Step {
  tool: Tool;
  struck: [cell: number, digits: number][];
}

/**
 * Solves a board as a person does: always the easiest deduction there is, one
 * after the other, and never a guess. The kind of deduction a board cannot do
 * without is its belt.
 *
 * Every deduction only strikes digits that cannot be right. A board that is
 * solved this way therefore has exactly one solution, and no search is needed
 * to prove it.
 */
export class Solver {
  /** The digits still open in each cell, as bits. One bit is a settled cell. */
  readonly marks: number[];
  /** A cell with nothing left, which only a wrong digit on the board can bring about. */
  broken = false;

  private readonly size: number;
  private readonly geometry: Lines;
  private readonly rules: (tool: CageTool) => Rule[];
  /** The marks with which a rule last had nothing to say. */
  private readonly asked = new Map<Rule, number[]>();

  constructor(size: number, cages: readonly Cage[], marks?: readonly number[]) {
    this.size = size;
    this.geometry = linesOf(size);
    this.rules = rulesOf(size, cages);
    const all = allDigits(size);
    this.marks = new Array<number>(size * size).fill(all);
    marks?.forEach((mask, cell) => this.strike(cell, all & ~mask));
  }

  get solved(): boolean {
    return this.marks.every(isOne);
  }

  /** The easiest deduction there is, already carried out. Null if there is none up to this belt. */
  next(upTo: Level = 6): Step | null {
    for (const tool of TOOLS) {
      if (BELT_OF[tool] > upTo) return null;
      const struck = this.look(tool);
      if (struck.length === 0) continue;
      for (const [cell, digits] of struck) this.strike(cell, digits);
      return { tool, struck };
    }
    return null;
  }

  /** Strikes digits from a cell. A cell left with one digit takes it from its row and column. */
  strike(cell: number, digits: number): void {
    const before = this.marks[cell];
    const after = before & ~digits;
    if (after === before) return;
    this.marks[cell] = after;
    if (after === 0) this.broken = true;
    else if (isOne(after)) for (const peer of this.geometry.peers[cell]) this.strike(peer, after);
  }

  /** What the first deduction of this kind strikes, or nothing. */
  private look(tool: Tool): Step['struck'] {
    if (tool === 'only place') return this.onlyPlace();
    if (tool === 'pair') return this.group(2);
    if (tool === 'triple') return this.group(3);
    if (tool === 'two lines') return this.twoLines();
    for (const rule of this.rules(tool)) {
      const marks = rule.cells.map((cell) => this.marks[cell]);
      if (this.asked.get(rule)?.every((mark, j) => mark === marks[j])) continue;
      const kept = rule.keep(marks);
      if (!kept) this.broken = true;
      const struck = this.without(rule.cells, (j) => (kept ? marks[j] & ~kept[j] : 0));
      if (struck.length > 0) return struck;
      this.asked.set(rule, marks);
    }
    return [];
  }

  /** The cells that lose something, and what. */
  private without(cells: number[], gone: (j: number) => number): Step['struck'] {
    return cells.flatMap((cell, j) => (gone(j) ? [[cell, gone(j)]] : []));
  }

  private onlyPlace(): Step['struck'] {
    for (const line of this.geometry.lines) {
      let once = 0;
      let twice = 0;
      for (const cell of line) {
        twice |= once & this.marks[cell];
        once |= this.marks[cell];
      }
      for (const cell of line) {
        const only = this.marks[cell] & ~twice;
        if (isOne(only) && only !== this.marks[cell]) return [[cell, this.marks[cell] & ~only]];
      }
    }
    return [];
  }

  /**
   * So many cells of a line with only as many digits between them: those
   * digits are theirs. Seen from the other cells it is so many digits with
   * only as many places, and the smaller of the two is what a person looks for.
   */
  private group(count: number): Step['struck'] {
    for (const line of this.geometry.lines) {
      const open = line.filter((cell) => !isOne(this.marks[cell]));
      if (open.length < count * 2) continue;
      for (let pick = 1; pick < 1 << open.length; pick++) {
        const many = popcount(pick);
        if (many !== count && many !== open.length - count) continue;
        let union = 0;
        for (let j = 0; j < open.length; j++) if (pick & (1 << j)) union |= this.marks[open[j]];
        if (popcount(union) !== many) continue;
        const struck = this.without(open, (j) => (pick & (1 << j) ? 0 : this.marks[open[j]] & union));
        if (struck.length > 0) return struck;
      }
    }
    return [];
  }

  /** A digit that has the same two places in two rows is in those two columns, and the other way round. */
  private twoLines(): Step['struck'] {
    const { size, marks } = this;
    const { lines } = this.geometry;
    for (const across of [0, size]) {
      for (let digit = 1; digit <= size; digit++) {
        const places = lines
          .slice(across, across + size)
          .map((line) => line.reduce((mask, cell, j) => (marks[cell] & bit(digit) ? mask | (1 << j) : mask), 0));
        for (let a = 0; a < size; a++) {
          if (popcount(places[a]) !== 2) continue;
          for (let b = a + 1; b < size; b++) {
            if (places[b] !== places[a]) continue;
            const others = digitsOf(places[a]).flatMap((j) => lines[size - across + j - 1].filter((_, i) => i !== a && i !== b));
            const struck = this.without(others, (j) => marks[others[j]] & bit(digit));
            if (struck.length > 0) return struck;
          }
        }
      }
    }
    return [];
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
