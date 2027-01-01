import { displayPuzzleId } from '../core/types.ts';
import { dropGame, unfinishedGames } from '../game/storage.ts';
import { el } from '../kit/dom.ts';
import { openOverlay } from '../kit/panels.ts';
import { unfinishedGames as list, resumeWords } from '../kit/unfinished.ts';
import type { UnfinishedGame } from '../kit/unfinished.ts';
import type { AppContext } from './app-context.ts';
import { BELTS } from './belt.ts';

/** The row under the belts: back to what was left unfinished, and to the board that was just finished. Null if there is neither. */
export function carryOn(app: AppContext): HTMLElement | null {
  const button = (words: string, act: () => void, more = ''): HTMLElement => {
    const node = el('button', { class: `resume-open ${more}`.trim(), type: 'button' }, words);
    node.addEventListener('click', act);
    return node;
  };
  const games = unfinishedGames();
  const { finishedBoard } = app;
  const row: HTMLElement[] = [];
  if (games.length > 0) {
    const names = games.map(({ id }) => displayPuzzleId(id));
    row.push(button(resumeWords(names), () => (games.length === 1 ? app.play(games[0].id) : openList(app))));
  }
  if (finishedBoard) {
    const back = button('Finished board', () => app.showFinished(), 'plain');
    back.setAttribute('aria-label', `Finished board ${displayPuzzleId(finishedBoard)}`);
    row.push(back);
  }
  return row.length > 0 ? el('div', { class: 'carry-on' }, ...row) : null;
}

/** All of them, for the kit's list. `close` is for what has to go before one is opened. */
export const toPickUp = (app: AppContext, close = (): void => {}): UnfinishedGame[] =>
  unfinishedGames().map(({ id, savedAt, elapsedMs }) => ({
    name: displayPuzzleId(id),
    what: `${BELTS[id.level].name} · ${id.size}×${id.size}`,
    savedAt,
    elapsedMs,
    question: `Throw ${displayPuzzleId(id)} away? Everything you have filled in is lost.`,
    resume: () => {
      close();
      app.play(id);
    },
    discard: () => dropGame(id),
  }));

function openList(app: AppContext): void {
  openOverlay((close) => {
    const done = el('button', { class: 'btn primary', type: 'button' }, 'Close');
    done.addEventListener('click', close);
    const rows = list(() => toPickUp(app, close), (left) => {
      // The page underneath counts them.
      app.goMenu();
      if (left === 0) close();
    });
    return el('div', { class: 'panel' }, el('h2', {}, 'Unfinished games'), rows, el('div', { class: 'panel-footer' }, done));
  });
}
