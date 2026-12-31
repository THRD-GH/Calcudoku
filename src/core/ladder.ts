/**
 * The ladder of this game: every kind of deduction, from the easiest to the hardest, and the
 * belt it belongs to. The solver rates a board by it, and a hint explains one step of it, so
 * the two always agree about what is easy.
 */
import { setOf, waysToFill } from './cages.ts';
import { bit, digitsOf, isOne, linesOf } from './lines.ts';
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

/** One deduction at one place on the board. */
export interface Rule {
  tool: CageTool;
  /** The cage it is read from, by its place in the list. None where it is a whole line. */
  cage?: number;
  /** The lines it is read in: the rows first, then the columns. */
  lines: number[];
  cells: number[];
  /**
   * What each of its cells can still be, given what all of them could be, as bits. The same
   * again where the deduction says nothing, and null where no digits fit at all. It is right
   * for any marks, not only for those that a board has on the way to its solution.
   */
  keep(marks: number[]): number[] | null;
}

/** What is left of a cage: the ways to fill it that the marks allow. */
interface Left {
  marks: number[];
  ways: number[][];
  /** What they leave each cell. */
  keep: number[];
  /** How many different sets of digits they use. */
  sets: number;
}

/** The deductions of a kind on this board. They are made when they are first asked for. */
export function rulesOf(size: number, cages: readonly Cage[]): (tool: CageTool) => Rule[] {
  const { lines, row, col } = linesOf(size);
  const cageOf: number[] = [];
  cages.forEach(({ cells }, k) => cells.forEach((cell) => (cageOf[cell] = k)));

  const looks = cages.map((cage) => {
    const every = waysToFill(size, cage);
    let last: Left | undefined;
    return (marks: number[]): Left => {
      if (last?.marks.every((mark, j) => mark === marks[j])) return last;
      // Most of the time a few digits have gone since the last look, and none has come back.
      const from = last?.marks.every((mark, j) => (marks[j] & ~mark) === 0) ? last.ways : every;
      const ways = from.filter((way) => way.every((digit, j) => marks[j] & bit(digit)));
      const keep = marks.map(() => 0);
      for (const way of ways) for (let j = 0; j < way.length; j++) keep[j] |= bit(way[j]);
      last = { marks: [...marks], ways, keep, sets: new Set(ways.map(setOf)).size };
      return last;
    };
  });

  /** A cage with no more than so many sets of digits left. */
  const inCages = (tool: CageTool, most: number): Rule[] =>
    cages.map(({ cells }, k) => ({
      tool,
      cage: k,
      lines: [],
      cells,
      keep(marks) {
        const { keep, sets } = looks[k](marks);
        if (sets === 0) return null;
        return sets > most ? marks : keep;
      },
    }));

  /** A digit that a cage has in one line whichever way it is filled is gone for the rest of that line. */
  const inLines = (): Rule[] =>
    cages.flatMap(({ cells: own }, k) =>
      [...new Set([...own.map((cell) => row[cell]), ...own.map((cell) => size + col[cell])])].flatMap((l): Rule[] => {
        const line = lines[l];
        const here = own.flatMap((cell, j) => (line.includes(cell) ? [j] : []));
        const rest = line.filter((cell) => !own.includes(cell));
        if (here.length < 2 || rest.length === 0) return [];
        return [
          {
            tool: 'cage in line',
            cage: k,
            lines: [l],
            cells: [...own, ...rest],
            keep(marks) {
              const { ways } = looks[k](marks.slice(0, own.length));
              if (ways.length === 0) return null;
              const always = ways.reduce((both, way) => both & here.reduce((all, j) => all | bit(way[j]), 0), -1);
              return marks.map((mark, j) => (j < own.length ? mark : mark & ~always));
            },
          },
        ];
      }),
    );

  /**
   * A line holds each digit once, so what it adds up to is known, and what it
   * multiplies up to as well. Take away the cages that are known, and what is
   * left has to come from the few cells that are still open. The same goes for
   * two lines side by side, with cages that lie across both.
   */
  const total = (tool: CageTool, group: number[], times: boolean): Rule => {
    const join = (a: number, b: number): number => (times ? a * b : a + b);
    const none = times ? 1 : 0;
    const inside = new Set(group.flatMap((l) => lines[l]));
    const touching = [...new Set([...inside].map((cell) => cageOf[cell]))];
    const cells = [...new Set([...inside, ...touching.flatMap((k) => cages[k].cells)])];
    const at: number[] = [];
    cells.forEach((cell, i) => (at[cell] = i));
    let whole = none;
    for (const _ of group) for (let digit = 1; digit <= size; digit++) whole = join(whole, digit);

    return {
      tool,
      lines: group,
      cells,
      keep(marks) {
        const settled = (cell: number): boolean => isOne(marks[at[cell]]);
        const value = (cell: number): number => digitsOf(marks[at[cell]])[0];
        const left = (k: number): Left => looks[k](cages[k].cells.map((cell) => marks[at[cell]]));
        // The inner cells and `here` come to the same as the outer cells and `there`.
        const inner: number[] = [];
        const outer: number[] = [];
        let here = none;
        let there = whole;
        for (const k of touching) {
          const { cells: own, sign, target } = cages[k];
          const within = own.filter((cell) => inside.has(cell));
          const out = own.filter((cell) => !inside.has(cell));
          const open = within.filter((cell) => !settled(cell));
          const openOut = out.filter((cell) => !settled(cell));
          if (open.length > 0 && out.length === 0) {
            const totals = new Set(left(k).ways.map((way) => way.reduce(join, none)));
            if (totals.size === 0) return null;
            if (totals.size === 1) {
              for (const it of totals) here = join(here, it);
              continue;
            }
          }
          if (sign === (times ? '×' : '+') && openOut.length < open.length) {
            here = join(here, target);
            for (const cell of out) if (settled(cell)) there = join(there, value(cell));
            outer.push(...openOut);
            continue;
          }
          for (const cell of within) if (settled(cell)) here = join(here, value(cell));
          inner.push(...open);
        }
        const few = [...inner, ...outer];
        if (few.length === 0 || few.length > MOST_OPEN) return marks;

        // Two of these cells may share a cage, which then has its say as well.
        const shared = [...new Set(few.map((cell) => cageOf[cell]))].flatMap((k) => {
          const places = cages[k].cells.map((cell) => few.indexOf(cell));
          return places.filter((j) => j >= 0).length < 2 ? [] : [{ places, ways: left(k).ways }];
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
          for (const digit of digitsOf(marks[at[few[j]]])) {
            if (now.some((other, i) => other === digit && (row[few[i]] === row[few[j]] || col[few[i]] === col[few[j]]))) continue;
            now.push(digit);
            if (j < inner.length) go(join(a, digit), b);
            else go(a, join(b, digit));
            now.pop();
          }
        };
        go(here, there);
        if (keep.includes(0)) return null;
        const after = [...marks];
        few.forEach((cell, j) => (after[at[cell]] = keep[j]));
        return after;
      },
    };
  };
  const single = lines.map((_, l) => [l]);
  const double = lines.flatMap((_, l) => ((l + 1) % size === 0 ? [] : [[l, l + 1]]));

  const make: Record<CageTool, () => Rule[]> = {
    'one set': () => inCages('one set', 1),
    'few sets': () => inCages('few sets', 3),
    'several sets': () => inCages('several sets', MOST_SETS),
    'line sum': () => single.map((group) => total('line sum', group, false)),
    'line product': () => single.map((group) => total('line product', group, true)),
    'cage in line': inLines,
    'two-line sum': () => double.map((group) => total('two-line sum', group, false)),
    'two-line product': () => double.map((group) => total('two-line product', group, true)),
  };
  const made: Partial<Record<CageTool, Rule[]>> = {};
  return (tool) => (made[tool] ??= make[tool]());
}
