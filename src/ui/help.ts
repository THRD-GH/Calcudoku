import { LEVELS } from '../core/types.ts';
import type { HoldSettings } from '../game/storage.ts';
import { el } from '../kit/dom.ts';
import { openOverlay } from '../kit/panels.ts';
import { BELTS, belt } from './belt.ts';
import { Board } from './board.ts';
import {
  ABOUT_BELTS,
  ABOUT_EXAMPLE,
  ABOUT_HOLDS,
  BELTS_ASK,
  CAGES,
  EXAMPLE,
  KEYBOARD,
  MORE_RULES,
  ON_THE_BAR,
  ON_YOUR_DEVICE,
  PUZZLES,
  RULES,
  STEPS,
  TOOLS_DO,
  TOTALS,
  WRITING,
  positionOf,
} from './help-text.ts';
import type { Picture } from './help-text.ts';
import { TOOLS, fullName } from './tools.ts';

/** How to play, with an example, and what everything does. The words are in help-text.ts. */
export function openHelp(settings: HoldSettings): void {
  openOverlay((close) => {
    const done = el('button', { class: 'btn primary', type: 'button' }, 'Close');
    done.addEventListener('click', close);
    return el(
      'div',
      { class: 'panel help' },
      el('h2', {}, 'How to play'),
      points(RULES),
      el('div', { class: 'signs' }, ...CAGES.map(cage)),
      points(MORE_RULES),
      el('h3', {}, 'An example'),
      el('p', {}, ABOUT_EXAMPLE),
      ...STEPS.map(step),
      el('h3', {}, 'Writing digits'),
      points(WRITING),
      el('h3', {}, 'The keys'),
      el('p', {}, ABOUT_HOLDS),
      ...tools(settings),
      el('p', {}, ON_THE_BAR),
      el('h3', {}, 'The belts'),
      el('p', {}, ABOUT_BELTS),
      ...LEVELS.map((level) => row(belt(level, 40), BELTS[level].name, BELTS_ASK[level])),
      totals(),
      el('h3', {}, 'The puzzles'),
      points(PUZZLES),
      el('h3', {}, 'On your device'),
      points(ON_YOUR_DEVICE),
      el('h3', {}, 'With a keyboard'),
      points(KEYBOARD),
      el('div', { class: 'panel-footer' }, done),
    );
  });
}

const points = (lines: readonly string[]): HTMLElement => el('ul', {}, ...lines.map((line) => el('li', {}, line)));

/** A drawing, and beside it what it stands for. */
const row = (drawing: Element, name: string, words: string): HTMLElement => el('div', { class: 'help-row' }, drawing, el('p', {}, el('b', {}, name), words));

const tools = (settings: HoldSettings): HTMLElement[] =>
  Object.entries(TOOLS_DO).map(([key, words]) => {
    const tool = TOOLS[key as keyof typeof TOOLS];
    return row(el('span', { class: `key ${tool.group}` }, tool.drawing()), fullName(tool, settings), words);
  });

/** One cage by itself. */
const cage = ({ target, digits, sum }: (typeof CAGES)[number]): HTMLElement =>
  el(
    'figure',
    {},
    el(
      'div',
      { class: 'strip', style: `--n:${digits.length}`, 'aria-hidden': 'true' },
      ...digits.map((digit, i) => el('i', { class: 'cell' }, i === 0 && el('b', { class: 'target', text: target }), el('span', { class: 'digit', text: String(digit) }))),
    ),
    el('figcaption', { text: sum }),
  );

/** The board of the example, and what there is to see on it. It is a picture: no finger and no Tab stops at it. */
function step(picture: Picture): HTMLElement {
  const board = new Board(EXAMPLE);
  board.spotlight(picture.look);
  board.paint({ ...positionOf(picture), selected: -1, wrong: new Set() });
  board.nodesOf([0])[0].tabIndex = -1;
  return el('div', { class: 'help-step' }, el('div', { 'aria-hidden': 'true' }, board.node), el('p', {}, picture.says));
}

const totals = (): HTMLElement =>
  el(
    'table',
    {},
    el('caption', { text: 'What a whole row or column comes to' }),
    el('tr', {}, el('td'), ...TOTALS.map(({ board }) => el('th', { scope: 'col', text: board }))),
    el('tr', {}, el('th', { scope: 'row', text: 'Added up' }), ...TOTALS.map(({ added }) => el('td', { text: added }))),
    el('tr', {}, el('th', { scope: 'row', text: 'Multiplied up' }), ...TOTALS.map(({ multiplied }) => el('td', { text: multiplied }))),
  );
