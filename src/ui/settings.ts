import { MOST_PUZZLES, SIZE_LABELS } from '../core/types.ts';
import { POOL_SIZES, makeBackup, restoreBackup } from '../game/storage.ts';
import type { HoldSettings } from '../game/storage.ts';
import { el } from '../kit/dom.ts';
import { openOverlay } from '../kit/panels.ts';
import { buttons, choice, dataRow, settingRow, switchRow, updateRow } from '../kit/settings.ts';
import { THEMES } from '../kit/theme.ts';
import type { AppContext } from './app-context.ts';

/** In the order of the other games. Clear leads, because it is the one that takes something away. */
const HOLDS: [keyof HoldSettings, string][] = [
  ['clearNeedsHold', 'Clear'],
  ['checkNeedsHold', 'Check'],
  ['hintNeedsHold', 'Hint'],
  ['undoNeedsHold', 'Undo'],
  ['marksNeedsHold', 'Marks'],
];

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
      switchRow('Keep the screen awake', 'While a puzzle is open.', () => settings.keepAwake, () => app.setKeepAwake(!settings.keepAwake)),
      settingRow(
        'Needs a hold',
        'So a stray tap does nothing.',
        buttons(HOLDS.map(([tool, label]) => ({ label, on: () => settings[tool], press: () => app.setHold(tool, !settings[tool]) }))),
      ),
      dataRow({
        app: 'calcudoku',
        name: 'Calcudoku',
        make: makeBackup,
        restore: restoreBackup,
        restored: () => {
          close();
          app.beginAgain();
        },
      }),
      updateRow(),
      el('div', { class: 'panel-footer' }, done),
    );
  });
}
