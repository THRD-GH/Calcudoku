import { BELT_OF, TOOLS, rulesOf } from './ladder.ts';
import type { CageTool, Rule, Struck, Tool } from './ladder.ts';
import { allDigits, bit, digitsOf, isOne, linesOf, popcount } from './lines.ts';
import type { Lines } from './lines.ts';
import type { Cage, Level } from './types.ts';

/** One deduction, and what it strikes. */
export interface Step {
  tool: Tool;
  struck: Struck;
}

/** A rule that has nothing to say is not asked again before one of its cells has changed. */
interface Asked {
  rule: Rule;
  idle: boolean;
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
  private readonly asked: Partial<Record<CageTool, Asked[]>> = {};
  /** For each cell the rules that look at it. */
  private readonly looking: Asked[][];

  constructor(size: number, cages: readonly Cage[], marks?: readonly number[]) {
    this.size = size;
    this.geometry = linesOf(size);
    this.rules = rulesOf(size, cages);
    const all = allDigits(size);
    this.marks = new Array<number>(size * size).fill(all);
    this.looking = this.marks.map(() => []);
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
    for (const it of this.looking[cell]) it.idle = false;
    if (after === 0) this.broken = true;
    else if (isOne(after)) for (const peer of this.geometry.peers[cell]) this.strike(peer, after);
  }

  /** What the first deduction of this kind strikes, or nothing. */
  private look(tool: Tool): Struck {
    if (tool === 'only place') return this.onlyPlace();
    if (tool === 'pair') return this.group(2);
    if (tool === 'triple') return this.group(3);
    if (tool === 'two lines') return this.twoLines();
    for (const it of (this.asked[tool] ??= this.rules(tool).map((rule) => this.follow(rule)))) {
      if (it.idle) continue;
      const struck = it.rule.strikes(this.marks);
      if (!struck) this.broken = true;
      else if (struck.length > 0) return struck;
      it.idle = true;
    }
    return [];
  }

  private follow(rule: Rule): Asked {
    const it = { rule, idle: false };
    for (const cell of rule.cells) this.looking[cell].push(it);
    return it;
  }

  private onlyPlace(): Struck {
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
  private group(count: number): Struck {
    for (const line of this.geometry.lines) {
      const open = line.filter((cell) => !isOne(this.marks[cell]));
      if (open.length < count * 2) continue;
      for (let pick = 1; pick < 1 << open.length; pick++) {
        const many = popcount(pick);
        if (many !== count && many !== open.length - count) continue;
        let union = 0;
        for (let j = 0; j < open.length; j++) if (pick & (1 << j)) union |= this.marks[open[j]];
        if (popcount(union) !== many) continue;
        const struck = open.flatMap((cell, j): Struck => (!(pick & (1 << j)) && this.marks[cell] & union ? [[cell, this.marks[cell] & union]] : []));
        if (struck.length > 0) return struck;
      }
    }
    return [];
  }

  /** A digit that has the same two places in two rows is in those two columns, and the other way round. */
  private twoLines(): Struck {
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
            const struck = others.flatMap((cell): Struck => (marks[cell] & bit(digit) ? [[cell, bit(digit)]] : []));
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
