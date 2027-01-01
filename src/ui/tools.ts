import type { HoldSettings } from '../game/storage.ts';
import { checkIcon, eraseIcon, hintIcon, marksIcon, pauseIcon, redoIcon, undoIcon } from '../kit/icons.ts';
import { restartIcon } from './icons.ts';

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
 * The tools beside the numbers, three to a row, and a row for each group: what helps to solve,
 * what changes the board, and what is about the puzzle as a whole.
 */
export const TOOLS = {
  marks: tool('Marks', 'aid', marksIcon, 'marksNeedsHold'),
  check: tool('Check', 'aid', checkIcon, 'checkNeedsHold'),
  hint: tool('Hint', 'aid', hintIcon, 'hintNeedsHold'),
  undo: tool('Undo', 'edit', undoIcon, 'undoNeedsHold'),
  redo: tool('Redo', 'edit', redoIcon, 'undoNeedsHold'),
  clear: tool('Clear', 'edit', eraseIcon, 'clearNeedsHold'),
  pause: tool('Pause', 'session', pauseIcon),
  restart: tool('Restart', 'session', restartIcon),
};

export const needsHold = ({ hold }: Tool, settings: HoldSettings): boolean => hold !== undefined && settings[hold];

/** Its name in words, and whether it has to be held. */
export const fullName = (tool: Tool, settings: HoldSettings): string => (needsHold(tool, settings) ? `${tool.name} (hold)` : tool.name);
