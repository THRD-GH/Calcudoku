import { MOST_PUZZLES, SIZE_LABELS } from '../core/types.ts';
import { POOL_SIZES } from '../game/storage.ts';
import { el } from '../kit/dom.ts';
import { openOverlay } from '../kit/panels.ts';
import { choice, settingRow } from '../kit/settings.ts';
import { THEMES } from '../kit/theme.ts';
import type { AppContext } from './app-context.ts';

export function openSettings(app: AppContext): void {
  const { settings } = app;
  openOverlay((close) => {
    const done = el('button', { class: 'btn primary', type: 'button' }, 'Done');
    done.addEventListener('click', close);
    const counts = POOL_SIZES.map((count) => ({ value: count, label: count.toLocaleString('en-GB') }));
    return el(
      'div',
      { class: 'panel' },
      el('h2', {}, 'Settings'),
      settingRow(
        'Puzzles per belt',
        `More adds new puzzles and keeps the ones you have. ${SIZE_LABELS[4]} ends at ${MOST_PUZZLES[4]}, so that no puzzle comes twice.`,
        choice(counts, () => settings.poolSize, (count) => app.setPoolSize(count)),
      ),
      settingRow('Theme', null, choice(THEMES, () => settings.theme, (theme) => app.setTheme(theme))),
      el('div', { class: 'panel-footer' }, done),
    );
  });
}
