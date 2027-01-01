import { el } from '../kit/dom.ts';
import { openOverlay } from '../kit/panels.ts';
import type { AppContext } from './app-context.ts';

/** What there is on the main page, for somebody in the middle of a puzzle. */
export function openPuzzleMenu(app: AppContext): void {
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
        item('Stats', 'Your times, then back to this puzzle', () => app.goStats()),
        item('Settings', 'Theme, screen, backup and new versions', () => app.openSettings()),
        item('How to play', 'The rules and what the keys do', () => app.openHelp()),
      ),
      el('div', { class: 'panel-footer' }, done),
    );
  });
}
