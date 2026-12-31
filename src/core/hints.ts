/** What the kit's hints have to know about this game: the shape of a board, and the ladder. */
import type { HintGeometry, HintTool } from '../kit/hint.ts';
import { TOOLS, rulesOf } from './ladder.ts';
import type { LineTool, Rule } from './ladder.ts';
import { linesOf } from './lines.ts';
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

/** The whole ladder, easiest first. */
export function hintTools(size: number, cages: readonly Cage[]): (HintTool | Rule[])[] {
  const rules = rulesOf(size, cages);
  return TOOLS.flatMap((tool): (HintTool | Rule[])[] => (tool in KIT ? KIT[tool as LineTool] : [rules(tool as Exclude<typeof tool, LineTool>)]));
}
