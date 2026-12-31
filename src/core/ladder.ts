/**
 * The ladder of this game: every kind of deduction, from the easiest to the hardest, and the
 * belt it belongs to. The solver rates a board by it, and a hint explains one step of it, so
 * the two always agree about what is easy.
 */
import { emptyCage, leaves } from './cages.ts';
import type { Left } from './cages.ts';
import { bit, digitsOf, isOne, linesOf, lowest } from './lines.ts';
import type { Cage, Level } from './types.ts';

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

/** What every game with rows and columns has. The solver has its own code for these, and so do the kit's hints. */
export type LineTool = 'only place' | 'pair' | 'triple' | 'two lines';
/** What comes from the cages. */
export type CageTool = Exclude<Tool, LineTool>;

/** More than this many sets in one cage is more than a person keeps in mind. */
const MOST_SETS = 8;
/**
 * How many open cells may be left when a line is added or multiplied up. With
 * two, a person sees a small sum or a difference. With three, some of them
 * outside the line, it is bookkeeping.
 */
const MOST_OPEN = 2;

/** Digits that go from cells, as bits. */
export type Struck = [cell: number, digits: number][];

/** What a line adds or multiplies up to, for a hint that has to show it. */
export interface Sum {
  /** What the whole line comes to, or both lines together. */
  whole: number;
  /**
   * What is known of it: a digit, or all of a cage. If a cage reaches over the edge, the
   * digits it has out there do not count.
   */
  parts: { cage?: number; amount: number; outside: number[] }[];
  /** The open cells of the line that no part has in it. */
  inner: number[];
  /** The open cells outside it that a part has in it. */
  outer: number[];
}

/** One deduction at one place on the board. */
export interface Rule {
  tool: CageTool;
  /** The cage it is read from, by its place in the list. None where it is a whole line. */
  cage?: number;
  /** The lines it is read in: the rows first, then the columns. */
  lines: number[];
  /** Every cell it looks at. */
  cells: number[];
  /**
   * What it strikes on a board with these marks: a digit, or several as bits, for each cell.
   * Null where no digits fit at all. It is right for any marks, not only for those that a
   * board has on the way to its solution.
   */
  strikes(marks: readonly number[]): Struck | null;
  /** The sum it is read from, if there is one. */
  sum?(marks: readonly number[]): Sum | null;
}

/** A line, or two side by side, with the cages in it. Of each the cells inside, and those that stick out. */
interface Span {
  lines: number[];
  parts: { k: number; inside: number[]; outside: number[] }[];
}

/** The deductions of a kind on this board. They are made when they are first asked for. */
export function rulesOf(size: number, cages: readonly Cage[]): (tool: CageTool) => Rule[] {
  const { lines, row, col } = linesOf(size);
  const cageOf: number[] = new Array<number>(size * size).fill(-1);
  cages.forEach(({ cells }, k) => cells.forEach((cell) => (cageOf[cell] = k)));

  const last: Left[] = cages.map((cage) => emptyCage(size, cage));
  /** What is left of a cage. Most of the time a few digits have gone since the last look, and none has come back. */
  const look = (k: number, marks: readonly number[]): Left => {
    const { cells } = cages[k];
    const before = last[k];
    let same = true;
    let fewer = true;
    for (let j = 0; j < cells.length; j++) {
      const mark = marks[cells[j]];
      if (mark === before.marks[j]) continue;
      same = false;
      if (mark & ~before.marks[j]) fewer = false;
    }
    if (same) return before;
    const { ways } = fewer ? before : emptyCage(size, cages[k]);
    return (last[k] = leaves(ways, cells.map((cell) => marks[cell])));
  };

  /** A cage with no more than so many sets of digits left. */
  const inCages = (tool: CageTool, most: number): Rule[] =>
    cages.map(({ cells }, k) => ({
      tool,
      cage: k,
      lines: [],
      cells,
      strikes(marks) {
        const { keep, sets } = look(k, marks);
        if (sets === 0) return null;
        const struck: Struck = [];
        if (sets > most) return struck;
        for (let j = 0; j < cells.length; j++) {
          const gone = marks[cells[j]] & ~keep[j];
          if (gone) struck.push([cells[j], gone]);
        }
        return struck;
      },
    }));

  /** A digit that a cage has in one line whichever way it is filled is gone for the rest of that line. */
  const inLines = (): Rule[] =>
    cages.flatMap(({ cells }, k) =>
      [...new Set([...cells.map((cell) => row[cell]), ...cells.map((cell) => size + col[cell])])].flatMap((l): Rule[] => {
        const own = cells.flatMap((cell, j) => (lines[l].includes(cell) ? [j] : []));
        const rest = lines[l].filter((cell) => !cells.includes(cell));
        if (own.length < 2 || rest.length === 0) return [];
        return [
          {
            tool: 'cage in line',
            cage: k,
            lines: [l],
            cells: [...cells, ...rest],
            strikes(marks) {
              const { ways } = look(k, marks);
              if (ways.length === 0) return null;
              const struck: Struck = [];
              let always = -1;
              for (const way of ways) {
                let here = 0;
                for (const j of own) here |= bit(way[j]);
                always &= here;
                if (always === 0) return struck;
              }
              for (const cell of rest) if (marks[cell] & always) struck.push([cell, marks[cell] & always]);
              return struck;
            },
          },
        ];
      }),
    );

  const span = (...group: number[]): Span => {
    const within = (cell: number): boolean => group.some((l) => (l < size ? row[cell] === l : col[cell] === l - size));
    const touching = new Set(group.flatMap((l) => lines[l].map((cell) => cageOf[cell])));
    return {
      lines: group,
      parts: [...touching].map((k) => ({ k, inside: cages[k].cells.filter(within), outside: cages[k].cells.filter((cell) => !within(cell)) })),
    };
  };

  /**
   * A line holds each digit once, so what it adds up to is known, and what it
   * multiplies up to as well. Take away the cages that are known, and what is
   * left has to come from the few cells that are still open. The same goes for
   * two lines side by side, with cages that lie across both.
   */
  const total = (tool: CageTool, { lines: group, parts }: Span): Rule => {
    const times = tool === 'line product' || tool === 'two-line product';
    const none = times ? 1 : 0;
    const join = (a: number, b: number): number => (times ? a * b : a + b);
    let whole = none;
    for (let digit = 1; digit <= size; digit++) for (const _ of group) whole = join(whole, digit);

    /** What the digits of a cage come to, if it is the same whichever way it is filled. */
    const always = (k: number, marks: readonly number[]): number | null => {
      if (cages[k].sign === (times ? '×' : '+')) return cages[k].target;
      let same: number | null = null;
      for (const way of look(k, marks).ways) {
        let all = none;
        for (const digit of way) all = join(all, digit);
        if (same !== null && same !== all) return null;
        same = all;
      }
      return same;
    };

    /**
     * The open cells and the two sides of the sum: the inner cells and `here` come to the same
     * as the outer cells and `there`. Null if too many cells are open, or none. What it is
     * made of goes to `list`.
     */
    const weigh = (marks: readonly number[], list?: Sum['parts']): { inner: number[]; outer: number[]; here: number; there: number } | null => {
      const inner: number[] = [];
      const outer: number[] = [];
      let here = none;
      let there = whole;
      for (const { k, inside, outside } of parts) {
        const { sign, target } = cages[k];
        let open = 0;
        let openOut = 0;
        for (const cell of inside) if (!isOne(marks[cell])) open++;
        for (const cell of outside) if (!isOne(marks[cell])) openOut++;
        if (open > 0 && outside.length === 0) {
          const fixed = always(k, marks);
          if (fixed !== null) {
            here = join(here, fixed);
            list?.push({ cage: k, amount: fixed, outside: [] });
            continue;
          }
        }
        if (openOut < open && sign === (times ? '×' : '+')) {
          here = join(here, target);
          list?.push({ cage: k, amount: target, outside: outside.flatMap((cell) => (isOne(marks[cell]) ? [lowest(marks[cell])] : [])) });
          for (const cell of outside) {
            if (isOne(marks[cell])) there = join(there, lowest(marks[cell]));
            else outer.push(cell);
          }
        } else {
          for (const cell of inside) {
            if (isOne(marks[cell])) {
              here = join(here, lowest(marks[cell]));
              list?.push({ amount: lowest(marks[cell]), outside: [] });
            } else inner.push(cell);
          }
        }
        if (inner.length + outer.length > MOST_OPEN) return null;
      }
      return inner.length + outer.length > 0 ? { inner, outer, here, there } : null;
    };

    return {
      tool,
      lines: group,
      cells: parts.flatMap(({ k }) => cages[k].cells),
      sum(marks) {
        const list: Sum['parts'] = [];
        const it = weigh(marks, list);
        return it && { whole, parts: list, inner: it.inner, outer: it.outer };
      },
      strikes(marks) {
        const struck: Struck = [];
        const it = weigh(marks);
        if (!it) return struck;
        const { inner, outer, here, there } = it;
        const few = [...inner, ...outer];

        // Two of these cells may share a cage, which then has its say as well.
        const shared = [...new Set(few.map((cell) => cageOf[cell]))].flatMap((k) => {
          const places = cages[k].cells.map((cell) => few.indexOf(cell));
          return places.filter((j) => j >= 0).length < 2 ? [] : [{ places, ways: look(k, marks).ways }];
        });
        const keep = few.map(() => 0);
        const now: number[] = [];
        const go = (a: number, b: number): void => {
          const j = now.length;
          if (j === few.length) {
            if (a !== b) return;
            if (!shared.every(({ places, ways }) => ways.some((way) => places.every((i, n) => i < 0 || way[n] === now[i])))) return;
            now.forEach((digit, i) => (keep[i] |= bit(digit)));
            return;
          }
          for (const digit of digitsOf(marks[few[j]])) {
            if (now.some((other, i) => other === digit && (row[few[i]] === row[few[j]] || col[few[i]] === col[few[j]]))) continue;
            now.push(digit);
            if (j < inner.length) go(join(a, digit), b);
            else go(a, join(b, digit));
            now.pop();
          }
        };
        go(here, there);
        if (keep.includes(0)) return null;
        few.forEach((cell, j) => {
          if (marks[cell] & ~keep[j]) struck.push([cell, marks[cell] & ~keep[j]]);
        });
        return struck;
      },
    };
  };

  let single: Span[] | undefined;
  let double: Span[] | undefined;
  const singles = (tool: CageTool): Rule[] => (single ??= lines.map((_, l) => span(l))).map((it) => total(tool, it));
  const doubles = (tool: CageTool): Rule[] =>
    (double ??= lines.flatMap((_, l) => ((l + 1) % size === 0 ? [] : [span(l, l + 1)]))).map((it) => total(tool, it));

  const make: Record<CageTool, (tool: CageTool) => Rule[]> = {
    'one set': (tool) => inCages(tool, 1),
    'few sets': (tool) => inCages(tool, 3),
    'several sets': (tool) => inCages(tool, MOST_SETS),
    'line sum': singles,
    'line product': singles,
    'cage in line': inLines,
    'two-line sum': doubles,
    'two-line product': doubles,
  };
  const made: Partial<Record<CageTool, Rule[]>> = {};
  return (tool) => (made[tool] ??= make[tool](tool));
}
