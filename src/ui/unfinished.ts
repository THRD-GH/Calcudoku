import { displayPuzzleId } from '../core/types.ts';
import { dropGame, unfinishedGames } from '../game/storage.ts';
import { el } from '../kit/dom.ts';
import { openOverlay } from '../kit/panels.ts';
import { unfinishedGames as list } from '../kit/unfinished.ts';
import type { AppContext } from './app-context.ts';
import { BELTS } from './belt.ts';

/** The way back to what was left unfinished: straight into the game if there is one, or to a list. Null if there is none. */
export function resumeButton(app: AppContext): HTMLElement | null {
  const games = unfinishedGames();
  if (games.length === 0) return null;
  const words = games.length === 1 ? `Resume ${displayPuzzleId(games[0].id)}` : `${games.length} unfinished games`;
  const button = el('button', { class: 'resume-open', type: 'button' }, words);
  button.addEventListener('click', () => (games.length === 1 ? app.play(games[0].id) : openList(app)));
  return button;
}

function openList(app: AppContext): void {
  openOverlay((close) => {
    const done = el('button', { class: 'btn primary', type: 'button' }, 'Close');
    done.addEventListener('click', close);
    const rows = list(
      () =>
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
        })),
      (left) => {
        // The page underneath counts them.
        app.goMenu();
        if (left === 0) close();
      },
    );
    return el('div', { class: 'panel' }, el('h2', {}, 'Unfinished games'), rows, el('div', { class: 'panel-footer' }, done));
  });
}
