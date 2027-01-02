import { LEVELS, SIZES, SIZE_LABELS } from '../core/types.ts';
import type { Level } from '../core/types.ts';
import { puzzlesOn, solvedIn } from '../game/storage.ts';
import { buildStamp, el } from '../kit/dom.ts';
import { helpIcon, settingsIcon, statsIcon } from '../kit/icons.ts';
import { themeToggle } from '../kit/theme.ts';
import type { AppContext } from './app-context.ts';
import { BELTS, belt } from './belt.ts';
import { boardIcon } from './board-icon.ts';
import { iconButton } from './icons.ts';
import { carryOn } from './unfinished.ts';

/** The main page: which board, and which belt. */
export function buildMenu(app: AppContext): HTMLElement {
  return el(
    'div',
    { class: 'menu' },
    el(
      'header',
      { class: 'titlebar' },
      el('span', { class: 'id', text: 'Calcudoku' }),
      el(
        'div',
        { class: 'titlebar-actions' },
        themeToggle(() => app.settings, (theme) => app.setTheme(theme)),
        iconButton('Stats', statsIcon(), () => app.goStats()),
        iconButton('How to play', helpIcon(), () => app.openHelp()),
        iconButton('Settings', settingsIcon(), () => app.openSettings()),
      ),
    ),
    el(
      'div',
      { class: 'hero' },
      el('p', { class: 'kicker', text: 'DanDoku · Calcudoku' }),
      el('h1', { text: 'Pick your puzzle.' }),
      el('p', { text: 'Every row and column holds each digit once, and the digits in a cage make its number with its sign.' }),
    ),
    sizePicker(app),
    el('section', { class: 'levels' }, el('h2', { text: 'Choose a belt' }), ...LEVELS.map((level) => levelRow(app, level))),
    carryOn(app),
    el('footer', { class: 'menu-foot', text: buildStamp() }),
  );
}

function sizePicker(app: AppContext): HTMLElement {
  const row = el('div', { class: 'size-row', role: 'radiogroup', 'aria-label': 'Board size' });
  for (const size of SIZES) {
    const chosen = size === app.settings.size;
    const button = el(
      'button',
      { class: `size-choice${chosen ? ' on' : ''}`, type: 'button', role: 'radio', 'aria-checked': String(chosen) },
      boardIcon(size),
      el('b', { text: SIZE_LABELS[size] }),
      el('span', { text: `${size}×${size}` }),
    );
    button.addEventListener('click', () => app.setSize(size));
    row.append(button);
  }
  return el('section', { class: 'sizes' }, el('h2', { text: 'Choose a board' }), row);
}

function levelRow(app: AppContext, level: Level): HTMLElement {
  const { name, rank, descriptor, asks } = BELTS[level];
  const { size, poolSize } = app.settings;
  const done = solvedIn({ size, level }, poolSize);
  const left = (puzzlesOn(size, poolSize) - done).toLocaleString('en-GB');
  const line = el('span', { class: 'belt-line' });
  line.append(belt(level, 40), el('span', { class: 'name', text: name }));
  const play = el(
    'button',
    { class: 'level-play', type: 'button', 'aria-label': `Play ${name}, ${rank}: ${asks}. ${left} left.` },
    el(
      'span',
      { class: 'level-head' },
      line,
      el('span', { class: 'rank', text: `${rank} · ${descriptor}` }),
      el('span', { class: 'level-asks', text: asks }),
    ),
    el(
      'span',
      { class: 'level-meta' },
      el('span', { class: 'level-left', text: `${left} left` }),
      el('span', { class: 'level-done', text: done > 0 ? `${done} done` : '' }),
    ),
  );
  play.addEventListener('click', () => app.playNew({ size, level }));
  return el('div', { class: 'level-row' }, play);
}
