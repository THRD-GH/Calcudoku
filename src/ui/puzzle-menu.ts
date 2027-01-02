import { el } from '../kit/dom.ts';
import { openOverlay } from '../kit/panels.ts';
import type { AppContext } from './app-context.ts';

/** A new puzzle or this one again, and what there is on the main page, for somebody in the middle of one. */
export function openPuzzleMenu(app: AppContext, newPuzzle: () => void, restart: () => void): void {
  openOverlay((close) => {
    const item = (name: string, about: string, open: () => void): HTMLElement => {
      const node = el('button', { class: 'menu-item', type: 'button' }, el('b', {}, name), el('span', {}, about));
      node.addEventListener('click', () => {
        close();
        open();
      });
      return node;
    };
    const done = el('button', { class: 'btn primary', type: 'button' }, 'Close');
    done.addEventListener('click', close);
    return el(
      'div',
      { class: 'panel' },
      el('h2', {}, 'Puzzle menu'),
      el(
        'div',
        { class: 'menu-list' },
        item('New puzzle', 'Another one of the same belt and board', newPuzzle),
        item('Restart', 'Empty the board and start again', restart),
        item('Stats', 'Your times, then back to this puzzle', () => app.goStats()),
        item('Settings', 'Mistakes, marks, keys, theme and background', () => app.openSettings()),
        item('How to play', 'The rules and what the keys do', () => app.openHelp()),
      ),
      el('div', { class: 'panel-footer' }, done),
    );
  });
}
