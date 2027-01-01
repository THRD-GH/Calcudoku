/**
 * The stats: what has been solved on all boards, the times of the six belts on one board, and
 * the games that were left unfinished. A belt opens to show its puzzles. As in the other
 * DanDoku games it is a page to read, so it may be longer than the window. The unfinished
 * games come last here: there can be twelve, and the times would be below all of them.
 */
import { LEVELS, SIZES, SIZE_LABELS, displayPuzzleId } from '../core/types.ts';
import type { Level } from '../core/types.ts';
import { solvedPuzzles, statsOf } from '../game/stats.ts';
import type { Solved } from '../game/stats.ts';
import { resetPool, streak } from '../game/storage.ts';
import { el, formatDate, formatTime } from '../kit/dom.ts';
import { backIcon, foldIcon } from '../kit/icons.ts';
import { confirmDialog, toast } from '../kit/panels.ts';
import { choice } from '../kit/settings.ts';
import { throwAllAway, unfinishedGames } from '../kit/unfinished.ts';
import { list, many, word } from '../kit/words.ts';
import type { AppContext } from './app-context.ts';
import { BELTS, belt } from './belt.ts';
import { iconButton } from './icons.ts';
import { toPickUp } from './unfinished.ts';

export function buildStats(app: AppContext): HTMLElement {
  let { size } = app.settings;
  const everything = el('div');
  const unfinished = el('div');
  const table = el('div', { class: 'belt-table' });
  const oneBoard = el('section', {}, el('h2', { text: 'By board and belt' }));

  const drawUnfinished = (): void => {
    const games = () => toPickUp(app);
    unfinished.replaceChildren(unfinishedGames(games, drawUnfinished));
    // For a single game there is the bin beside it.
    if (games().length > 1) unfinished.append(throwAllAway(games, drawUnfinished));
  };

  const drawSolved = (): void => {
    const solved = solvedPuzzles();
    everything.replaceChildren(totals(solved));
    oneBoard.hidden = solved.length === 0;
    table.replaceChildren(
      el('div', { class: 'times head', 'aria-hidden': 'true' }, el('span', { text: 'Belt' }), ...['solved', 'best', 'average'].map((text) => el('span', { text }))),
      ...LEVELS.map((level) => beltRow(level, solved.filter(({ id }) => id.size === size && id.level === level))),
    );
  };

  /** One belt: how many were solved, the best time and the average. Once there is something to show, it opens. */
  const beltRow = (level: Level, puzzles: Solved[]): HTMLElement => {
    const { name } = BELTS[level];
    const line = (...numbers: string[]): HTMLElement =>
      el('span', { class: 'times' }, el('span', { class: 'whose' }, foldIcon(false), belt(level), name.replace(' belt', '')), ...numbers.map((text) => el('span', { text })));
    if (puzzles.length === 0) return el('div', { class: 'belt-row none' }, line('0', '–', '–'));

    const { best, averageMs, hints, checks } = statsOf(puzzles);
    const times = [formatTime(best.bestMs), formatTime(averageMs)];
    const label = `${name}: ${puzzles.length} solved, best time ${times[0]}, average ${times[1]}`;
    const row = el('details', { class: 'belt-row' }, el('summary', { 'aria-label': label }, line(String(puzzles.length), ...times)));
    row.addEventListener('toggle', () => {
      // There can be hundreds of them, so they are made when they are first asked for.
      if (row.childElementCount > 1) return;
      const reset = el('button', { class: 'btn', type: 'button' }, 'Reset this belt');
      reset.addEventListener('click', () => askToReset(level));
      const words = `${help(hints, checks) || 'No hints or checks'} so far. Tap a puzzle to play it again. Its best time stays.`;
      row.append(el('div', { class: 'belt-puzzles' }, el('p', { class: 'summary' }, words), ...puzzles.map(puzzleRow), reset));
    });
    return row;
  };

  const puzzleRow = ({ id, bestMs, bestAt, hints, checks }: Solved): HTMLElement => {
    const [name, time] = [displayPuzzleId(id), formatTime(bestMs)];
    const row = el(
      'button',
      { class: 'statrow', type: 'button', 'aria-label': `Play ${name} again, best time ${time}` },
      el('span', {}, name),
      el('span', { class: 'when' }, formatDate(bestAt)),
      el('b', {}, time),
      hints + checks > 0 && el('span', { class: 'when what' }, help(hints, checks)),
    );
    row.addEventListener('click', () => app.play(id));
    return row;
  };

  const askToReset = (level: Level): void =>
    confirmDialog(
      `Reset the ${BELTS[level].name.toLowerCase()} on the ${SIZE_LABELS[size]} board? Its times are lost, and all its puzzles are new again. Unfinished games stay.`,
      () => {
        resetPool({ size, level });
        drawSolved();
        toast('Reset');
      },
      'Reset',
    );

  const boards = choice(SIZES.map((value) => ({ value, label: SIZE_LABELS[value] })), () => size, (value) => {
    size = value;
    drawSolved();
  });
  boards.setAttribute('aria-label', 'Board');
  oneBoard.append(boards, table);

  const out = app.fromPuzzle ? 'Back to the puzzle' : 'Back to the menu';
  const back = el('button', { class: 'btn', type: 'button' }, out);
  back.addEventListener('click', () => app.goBack());

  drawSolved();
  drawUnfinished();
  return el(
    'div',
    { class: 'stats' },
    el('header', { class: 'titlebar' }, iconButton(out, backIcon(), () => app.goBack()), el('h1', { class: 'id', text: 'Stats' })),
    el('section', {}, el('h2', { text: 'All boards' }), everything),
    oneBoard,
    el('section', {}, el('h2', { text: 'Unfinished games' }), unfinished),
    back,
  );
}

/** "2 hints and 1 check", or nothing if there were none. */
const help = (hints: number, checks: number): string =>
  list([hints && many(hints, 'hint'), checks && many(checks, 'check')].filter((words) => words !== 0));

function totals(solved: Solved[]): HTMLElement {
  if (solved.length === 0) return el('p', { class: 'summary', text: 'Nothing solved yet. Every puzzle you solve is counted here, with its time.' });
  const { best, averageMs, hints, checks } = statsOf(solved);
  const tile = (value: number | string, label: string): HTMLElement => el('div', { class: 'tile' }, el('b', { text: value }), el('small', { text: label }));
  return el(
    'div',
    { class: 'tiles' },
    tile(solved.length, 'solved'),
    tile(formatTime(averageMs), 'average'),
    tile(formatTime(best.bestMs), `best · ${displayPuzzleId(best.id)}`),
    tile(streak(), 'day streak'),
    tile(hints, word(hints, 'hint')),
    tile(checks, word(checks, 'check')),
  );
}
