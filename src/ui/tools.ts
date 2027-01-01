import { checkIcon, eraseIcon, hintIcon, marksIcon, pauseIcon, redoIcon, undoIcon } from '../kit/icons.ts';
import { nextIcon, restartIcon } from './icons.ts';

export interface Tool {
  name: string;
  /** Each group has a colour, which says what a key does before its drawing is read. */
  group: 'edit' | 'aid' | 'session';
  drawing: () => SVGSVGElement;
  /** It goes off only when it is held. */
  hold: boolean;
}

const tool = (name: string, group: Tool['group'], drawing: () => SVGSVGElement, hold = false): Tool => ({ name, group, drawing, hold });

/**
 * The tools beside the numbers, row by row. They have the places they have in Kakuro. New
 * puzzle and Restart stand where it has its table and its zoom, which this game does not need.
 */
export const TOOLS = {
  next: tool('New puzzle', 'session', nextIcon),
  marks: tool('Marks', 'aid', marksIcon, true),
  check: tool('Check', 'aid', checkIcon, true),
  restart: tool('Restart', 'session', restartIcon),
  hint: tool('Hint', 'aid', hintIcon),
  pause: tool('Pause', 'session', pauseIcon),
  undo: tool('Undo', 'edit', undoIcon),
  redo: tool('Redo', 'edit', redoIcon),
  clear: tool('Clear', 'edit', eraseIcon, true),
};
