import type { HoldSettings } from '../game/storage.ts';
import { checkIcon, eraseIcon, hintIcon, marksIcon, pauseIcon, redoIcon, undoIcon } from '../kit/icons.ts';
import { calculatorIcon, tableIcon } from './icons.ts';

export interface Tool {
  name: string;
  /** Each group has a colour, which says what a key does before its drawing is read. */
  group: 'aid' | 'edit' | 'session';
  drawing: () => SVGSVGElement;
  /** The setting that says whether it has to be held. Without one a tap is always enough. */
  hold?: keyof HoldSettings;
}

const tool = (name: string, group: Tool['group'], drawing: () => SVGSVGElement, hold?: Tool['hold']): Tool => ({ name, group, drawing, hold });

/**
 * The tools beside the numbers, three to a row, and in the places they have in Kakuro: what
 * helps to solve, with Pause at its end, and under it what changes the board.
 */
export const TOOLS = {
  table: tool('Table', 'aid', tableIcon),
  marks: tool('Marks', 'aid', marksIcon, 'marksNeedsHold'),
  check: tool('Check', 'aid', checkIcon, 'checkNeedsHold'),
  calculator: tool('Calculator', 'aid', calculatorIcon),
  hint: tool('Hint', 'aid', hintIcon, 'hintNeedsHold'),
  pause: tool('Pause', 'session', pauseIcon),
  undo: tool('Undo', 'edit', undoIcon, 'undoNeedsHold'),
  redo: tool('Redo', 'edit', redoIcon, 'undoNeedsHold'),
  clear: tool('Clear', 'edit', eraseIcon, 'clearNeedsHold'),
};

export const needsHold = ({ hold }: Tool, settings: HoldSettings): boolean => hold !== undefined && settings[hold];

/** Its name in words, and whether it has to be held. */
export const fullName = (tool: Tool, settings: HoldSettings): string => (needsHold(tool, settings) ? `${tool.name} (hold)` : tool.name);
