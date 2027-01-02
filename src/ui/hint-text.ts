/**
 * What a hint says. Every sentence names the place it is read in, "in row 4" or "the 12+
 * cage at R3C5", because a reason the player cannot go and look at is none.
 */
import { emptyCage, leaves } from '../core/cages.ts';
import type { Reason } from '../core/hints.ts';
import { allDigits, digitsOf, isOne, linesOf, popcount } from '../core/lines.ts';
import { unused } from '../core/possible.ts';
import type { Cage, Puzzle } from '../core/types.ts';
import type { Hint, HintStep } from '../kit/hint.ts';
import { aNumber, list, many, word } from '../kit/words.ts';

export interface HintText {
  title: string;
  /** The digit it gives. */
  answer: string;
  /** The way to see it. */
  why: string;
  /** The cells to look at, the one with the answer first. */
  cells: number[];
}

/** The way to name a cell in every DanDoku game: R3C5 is the third row and the fifth column. */
export const cellName = (size: number, cell: number): string => `R${Math.floor(cell / size) + 1}C${(cell % size) + 1}`;

type Step = HintStep<Reason>;
type RuleStep = Extract<Step, { technique: 'rule' }>;

/** "a 1 and two 3s" */
const held = (digits: readonly number[]): string =>
  list([...new Set(digits)].sort((a, b) => a - b).map((digit) => [aNumber(digit), `two ${digit}s`, `three ${digit}s`][digits.filter((other) => other === digit).length - 1]));

const start = (words: string): string => words[0].toUpperCase() + words.slice(1);

export const grouped = (n: number): string => n.toLocaleString('en-GB');

/** A sum that stays on one line. */
export const together = (sign: string, parts: readonly (string | number)[]): string => parts.join(`\u00a0${sign}\u00a0`);

/** The digits of a cage as a sum: "1 + 4 + 5", or "5 − 2" with the larger one first. */
export const written = (sign: string, digits: readonly number[]): string =>
  together(sign, [...digits].sort((a, b) => (sign === '−' || sign === '÷' ? b - a : a - b)));

/** What that sum comes to. */
export function worth(sign: string, digits: readonly number[]): number {
  const [most, ...others] = [...digits].sort((a, b) => b - a);
  return others.reduce((a, b) => (sign === '+' ? a + b : sign === '−' ? a - b : sign === '×' ? a * b : a / b), most);
}

export function hintText({ size, cages }: Puzzle, values: readonly number[], hint: Hint<Reason>): HintText {
  const { lines, row, col } = linesOf(size);
  /** What the digits on the board leave open. The first step of a hint rests on nothing else. */
  const marks = unused(size, values);

  const at = (cell: number): string => cellName(size, cell);
  const cellsOf = (cells: readonly number[]): string => list(cells.map(at));
  const cageOf = ({ cells, sign, target }: Cage): string => `the ${target}${sign} cage at ${at(cells[0])}`;
  /** "row 4", or "rows 1 and 2". Lines of one kind only. */
  const linesNamed = (group: readonly number[]): string => {
    const kind = group[0] < size ? 'row' : 'column';
    return `${word(group.length, kind)} ${list(group.map((l) => (l % size) + 1))}`;
  };

  /** Whether a cell is told by what is left for it, or by what has gone from it, whichever is shorter. */
  const saysOnly = (cell: number, left: number): boolean => popcount(left) <= popcount(marks[cell] & ~left);
  /** What a rule leaves for some of its cells, in as few words as they allow. */
  const outcome = (cells: readonly number[], left: (cell: number) => number): string => {
    const said = new Map<string, number[]>();
    for (const cell of cells) {
      const now = left(cell);
      const words = isOne(now) ? `is ${digitsOf(now)[0]}` : saysOnly(cell, now) ? `can only be ${list(digitsOf(now), 'or')}` : `cannot be ${list(digitsOf(marks[cell] & ~now), 'or')}`;
      said.set(words, [...(said.get(words) ?? []), cell]);
    }
    if (said.size > 3) return `fewer digits are left for ${cellsOf(cells)}`;
    return list([...said].map(([words, where]) => `${cellsOf(where)} ${words}`));
  };

  /** What fits in one cage. */
  const inCage = (step: RuleStep, cage: Cage, left: (cell: number) => number): Omit<HintText, 'answer'> => {
    const { cells, sign, target } = cage;
    const it = cageOf(cage);
    const looking = [...cells, hint.cell];
    const settled = outcome(step.cells, left);
    if (step.rule.tool === 'several sets') return { title: 'Several sets of digits', why: `However ${it} is filled, ${settled}.`, cells: looking };

    const { ways } = emptyCage(size, cage);
    const now = leaves(ways, cells.map((cell) => marks[cell]));
    /** With nothing in the way but the digits of the cage itself. */
    const alone = leaves(ways, cells.map((cell) => (values[cell] ? marks[cell] : allDigits(size))));
    const sums = (found: readonly number[][]): string[] => [...new Set(found.map((way) => written(sign, way)))];
    const fits = sums(now.ways);
    const only = list(fits, 'or');
    const free = fits.length === sums(alone.ways).length;
    const crossed = 'Because of the digits in its rows and columns';

    const has = cells.flatMap((cell) => values[cell] || []);
    const already = has.length > 0 ? `${start(it)} has ${held(has)} already` : '';
    if (has.length === cells.length - 1) {
      const why = fits.length > 1 ? `It can only be ${only}` : free ? `Only ${only} makes ${target}` : `${crossed} only ${only} fits`;
      return { title: 'Last cell of a cage', why: `${already}. ${why}, so ${settled}.`, cells: looking };
    }
    const can = already
      ? free
        ? `${already} and can only be ${only}`
        : `${already}. ${crossed} it can only be ${only}`
      : free
        ? `${start(it)} can only be ${only}`
        : `${crossed}, ${it} can only be ${only}`;

    /** What the open cells need between them. */
    const needed = cells.reduce((all, cell, j) => (values[cell] ? all : all | now.keep[j]), 0);
    const plain = step.cells.every((cell) => (saysOnly(cell, left(cell)) ? left(cell) === needed : (marks[cell] & ~left(cell) & needed) === 0));
    const byItself = step.cells.every((cell) => (alone.keep[cells.indexOf(cell)] & ~left(cell)) === 0);
    const so = (): string => {
      if (plain) return `So ${settled}`;
      if (byItself) return `No digit comes twice in a row or column, so ${settled}`;
      const [cell] = step.cells;
      const digit = left(cell);
      if (step.cells.length === 1 && isOne(digit)) {
        const the = `the ${digitsOf(digit)[0]}`;
        if ((marks[cell] & needed) === digit) return `Of these digits only ${the} fits in ${at(cell)}`;
        const others = cells.reduce((all, other) => (other === cell ? all : all | marks[other]), 0);
        if (fits.length === 1 && (others & digit) === 0) return `Of these digits ${the} fits only in ${at(cell)}`;
      }
      return free ? `${crossed}, ${settled}` : `However it is filled, ${settled}`;
    };
    return { title: word(fits.length, 'One set of digits', 'Several sets of digits'), why: `${can}. ${so()}.`, cells: looking };
  };

  /** A digit that a cage has in a line whichever way it is filled. */
  const inLine = (step: RuleStep, cage: Cage, left: (cell: number) => number): Omit<HintText, 'answer'> => {
    const line = linesNamed(step.rule.lines);
    const settles = step.cells.every((cell) => isOne(left(cell)));
    const loses = settles ? step.cells : step.rule.cells.filter((cell) => !cage.cells.includes(cell) && marks[cell] & ~left(cell));
    const takes = digitsOf(loses.reduce((all, cell) => all | (marks[cell] & ~left(cell)), 0));
    const so = settles ? outcome(step.cells, left) : `no other cell of ${line} can take ${word(takes.length, 'it', 'them')}`;
    return {
      title: `A cage rules out ${word(takes.length, 'a digit', 'digits')}`,
      why: `However ${cageOf(cage)} is filled, it has ${held(takes)} in ${line}. So ${so}.`,
      cells: [...cage.cells, ...loses, hint.cell],
    };
  };

  /** What a line adds or multiplies up to, and what that leaves for the cells that are open. */
  const inTotal = (step: RuleStep, left: (cell: number) => number): Omit<HintText, 'answer'> => {
    const { rule } = step;
    const { whole, parts, inner, outer } = rule.sum!(marks)!;
    const times = rule.tool.endsWith('product');
    const [sign, back] = times ? ['×', '÷'] : ['+', '−'];
    const one = rule.lines.length === 1;

    let has = times ? 1 : 0;
    const shown = parts.map(({ cage, amount, outside }) => {
      const here = outside.reduce((rest, digit) => (times ? rest / digit : rest - digit), amount);
      has = times ? has * here : has + here;
      if (outside.length > 0) return `(${together(back, [grouped(amount), ...outside])})`;
      if (cage === undefined || cages[cage].sign === sign) return grouped(amount);
      // The number on the cage is not what it brings, so its digits have to be seen.
      const { ways } = leaves(emptyCage(size, cages[cage]).ways, cages[cage].cells.map((cell) => marks[cell]));
      const sums = [...new Set(ways.map((way) => written(sign, way)))];
      return sums.length === 1 ? `(${sums[0]})` : grouped(amount);
    });
    const all = shown.length > 1 ? shown.join(` ${sign} `) : shown[0].replace(/[()]/g, '');
    const sum = all === grouped(has) ? all : `${all} = ${grouped(has)}`;

    const it = one ? 'it makes' : 'they make';
    const without = inner.length === 0 ? `With ${cellsOf(outer)}` : outer.length === 0 ? `Without ${cellsOf(inner)}` : `With ${at(outer[0])} in place of ${at(inner[0])}`;
    const settled = outcome(step.cells, left);
    const few = [...inner, ...outer];
    let so: string;
    if (few.length === 1) {
      const [a, b] = inner.length > 0 ? [whole, has] : [has, whole];
      so = `So ${at(few[0])} is ${times ? a / b : a - b}.`;
    } else if (inner.length === 1) {
      const [x, y] = [at(inner[0]), at(outer[0])];
      so = `${times ? ratio(x, y, whole, has) : difference(x, y, whole - has)}, so ${settled}.`;
    } else {
      const [a, b] = inner.length > 0 ? [whole, has] : [has, whole];
      const both = `These two then ${times ? 'multiply' : 'add'} up to ${times ? a / b : a - b}`;
      const shared = cages.find(({ cells }) => few.every((cell) => cells.includes(cell)));
      so = shared ? `${both}. Both are in ${cageOf(shared)}, so ${settled}.` : `${both}, so ${settled}.`;
    }

    const kind = rule.lines[0] < size ? 'row' : 'column';
    const seen = new Set([...rule.lines.flatMap((l) => lines[l]), ...parts.flatMap(({ cage }) => (cage === undefined ? [] : cages[cage].cells)), ...few]);
    return {
      title: `${times ? 'Multiplying' : 'Adding'} up ${one ? `a ${kind}` : `two ${kind}s`}`,
      why: `${start(linesNamed(rule.lines))} ${times ? word(rule.lines.length, 'multiplies', 'multiply') : word(rule.lines.length, 'adds', 'add')} up to ${grouped(whole)}. ${without} ${it} ${sum}. ${so}`,
      cells: [...seen, hint.cell],
    };
  };

  const byRule = (step: RuleStep): Omit<HintText, 'answer'> => {
    const { rule } = step;
    const kept = rule.keep(rule.cells.map((cell) => marks[cell]))!;
    const left = (cell: number): number => kept[rule.cells.indexOf(cell)];
    if (rule.cage === undefined) return inTotal(step, left);
    return rule.tool === 'cage in line' ? inLine(step, cages[rule.cage], left) : inCage(step, cages[rule.cage], left);
  };

  /** What every game with rows and columns has, in the words of the other games. */
  const byLine = (step: Exclude<Step, RuleStep>): Omit<HintText, 'answer'> => {
    const { technique, units, clears, cells, digits } = step;
    const inside = units.length > 0 ? linesNamed(units) : '';
    const looking = [...cells, hint.cell];
    const group = digits.length === 2 ? 'pair' : 'triple';
    switch (technique) {
      case 'hidden single':
        return { title: 'Hidden single', why: `In ${inside} only ${at(cells[0])} can still take ${aNumber(digits[0])}.`, cells: looking };
      case 'naked single': {
        const others = digitsOf(allDigits(size)).filter((digit) => digit !== digits[0]);
        return {
          title: 'Naked single',
          why: `Row ${row[cells[0]] + 1} and column ${col[cells[0]] + 1} already have ${list(others)} between them. That leaves only ${digits[0]} for ${at(cells[0])}.`,
          cells: looking,
        };
      }
      case 'naked subset':
        return {
          title: `Naked ${group}`,
          why: `In ${inside}, ${cellsOf(cells)} can only be ${list(digits, 'or')} between them. So no other cell of ${inside} can take those digits.`,
          cells: looking,
        };
      case 'hidden subset':
        return { title: `Hidden ${group}`, why: `In ${inside} the digits ${list(digits)} can only go in ${cellsOf(cells)}. So nothing else fits there.`, cells: looking };
      default: {
        const out = linesNamed(clears);
        return { title: 'X-wing', why: `In ${inside} the ${digits[0]} can only go in ${out}. So no other cell of ${out} can take it.`, cells: looking };
      }
    }
  };

  const { cell, digit, steps, first } = hint;
  const { title, why, cells } = first.technique === 'rule' ? byRule(first) : byLine(first);
  return {
    title,
    answer: `${at(cell)} is ${digit}.${steps > 1 ? ` It takes ${many(steps, 'step')} to get there.` : ''}`,
    why: steps > 1 ? `First: ${why}` : why,
    cells: [...new Set([cell, ...cells])],
  };
}

/** "R3C5 is then 2 more than R4C2" */
function difference(x: string, y: string, by: number): string {
  if (by === 0) return `${x} is then the same as ${y}`;
  return `${x} is then ${Math.abs(by)} ${by > 0 ? 'more' : 'less'} than ${y}`;
}

/** "R3C5 is then 2 times R4C2" */
function ratio(x: string, y: string, whole: number, has: number): string {
  if (whole === has) return `${x} is then the same as ${y}`;
  if (whole % has === 0) return `${x} is then ${many(whole / has, 'time')} ${y}`;
  if (has % whole === 0) return `${y} is then ${many(has / whole, 'time')} ${x}`;
  let [a, b] = [whole, has];
  while (b > 0) [a, b] = [b, a % b];
  return `${many(has / a, 'time')} ${x} is then ${many(whole / a, 'time')} ${y}`;
}
