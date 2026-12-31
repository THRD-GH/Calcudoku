/** What the kit's hints have to know about this game: the shape of a board, and the ladder. */
import type { HintGeometry, HintRule, HintTool } from '../kit/hint.ts';
import { TOOLS, rulesOf } from './ladder.ts';
import type { CageTool, LineTool, Rule } from './ladder.ts';
import { allDigits, linesOf } from './lines.ts';
import type { Cage } from './types.ts';

/** Rows and columns, and no boxes. */
export function geometryOf(size: number): HintGeometry {
  const { lines, peers } = linesOf(size);
  const along = Array.from({ length: size }, (_, i) => i);
  return { digits: size, units: lines, peers, overlaps: [], lines: [along, along.map((i) => i + size)], order: [...lines.keys()] };
}

/** How the kit calls what it can do by itself. A digit with only one place left is where it always begins. */
const KIT: Record<LineTool, HintTool[]> = {
  'only place': [],
  pair: ['naked 2', 'hidden 2'],
  triple: ['naked 3', 'hidden 3'],
  'two lines': ['fish 2'],
};

/** A deduction of this game as the kit takes it, with what a hint has to name. */
export type Reason = HintRule & Pick<Rule, 'tool' | 'cage' | 'lines' | 'sum'>;

/** The kit asks with the marks of the rule's own cells, and wants to know what they leave. */
const reason = (size: number, { tool, cage, lines, cells, strikes, sum }: Rule): Reason => ({
  tool,
  cage,
  lines,
  cells,
  sum,
  keep(masks) {
    const marks = new Array<number>(size * size).fill(allDigits(size));
    cells.forEach((cell, j) => (marks[cell] = masks[j]));
    const struck = strikes(marks);
    if (!struck) return null;
    for (const [cell, digits] of struck) marks[cell] &= ~digits;
    return cells.map((cell) => marks[cell]);
  },
});

/** The whole ladder, easiest first. */
export function hintTools(size: number, cages: readonly Cage[]): (HintTool | Reason[])[] {
  const rules = rulesOf(size, cages);
  return TOOLS.flatMap((tool): (HintTool | Reason[])[] =>
    tool in KIT ? KIT[tool as LineTool] : [rules(tool as CageTool).map((rule) => reason(size, rule))],
  );
}
