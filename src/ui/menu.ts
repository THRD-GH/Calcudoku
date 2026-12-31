import { POOL_SIZE } from '../core/puzzles.ts';
import { LEVELS, SIZES, SIZE_LABELS } from '../core/types.ts';
import type { Level } from '../core/types.ts';
import { el } from '../kit/dom.ts';
import type { AppContext } from './app-context.ts';
import { BELTS, belt } from './belt.ts';

/** The main page: which board, and which belt. */
export function buildMenu(app: AppContext): HTMLElement {
  return el(
    'div',
    { class: 'menu' },
    el(
      'header',
      { class: 'titlebar' },
      el('span', { class: 'id', text: 'Calcudoku' }),
      el('div', { class: 'titlebar-actions' }, app.themeButton()),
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
  );
}

function sizePicker(app: AppContext): HTMLElement {
  const row = el('div', { class: 'size-row', role: 'radiogroup', 'aria-label': 'Board size' });
  for (const size of SIZES) {
    const chosen = size === app.size;
    const button = el(
      'button',
      { class: `size-choice${chosen ? ' on' : ''}`, type: 'button', role: 'radio', 'aria-checked': String(chosen) },
      el('i', { class: 'size-glyph', style: `--n:${size}`, 'aria-hidden': 'true' }),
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
  const done = app.solved(app.size, level);
  const left = POOL_SIZE - done;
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
  play.addEventListener('click', () => app.playNext({ size: app.size, level }));
  return el('div', { class: 'level-row' }, play);
}
