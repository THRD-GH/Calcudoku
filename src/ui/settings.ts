import { MOST_PUZZLES, SIZE_LABELS } from '../core/types.ts';
import { POOL_SIZES, makeBackup, restoreBackup } from '../game/storage.ts';
import type { Settings, Side } from '../game/storage.ts';
import { el } from '../kit/dom.ts';
import { holdRow } from '../kit/holds.ts';
import { openOverlay } from '../kit/panels.ts';
import { backgroundRow, buttons, choice, dataRow, sections, settingRow, switchRow, updateRow } from '../kit/settings.ts';
import { THEMES } from '../kit/theme.ts';
import type { AppContext } from './app-context.ts';
import * as backgrounds from './backgrounds.ts';

/** The settings that are on or off. */
type Switch = { [K in keyof Settings]: Settings[K] extends boolean ? K : never }[keyof Settings];

/**
 * Named, ordered and divided as in the other DanDoku games: how a puzzle is played, and how
 * the game looks.
 */
export function openSettings(app: AppContext): void {
  const { settings } = app;
  const set = <K extends keyof Settings>(key: K, value: Settings[K]): void => {
    settings[key] = value;
    app.settingsChanged();
  };
  const toggle = (key: Switch, title: string, detail: string): HTMLElement =>
    switchRow(title, detail, () => settings[key], () => set(key, !settings[key]));
  /** Several that belong together, each on or off. */
  const several = (...switches: [Switch, string][]): HTMLElement =>
    buttons(switches.map(([key, label]) => ({ label, on: () => settings[key], press: () => set(key, !settings[key]) })));
  const side = (key: 'keypadSide' | 'landscapeSide', left: string, right: string): HTMLElement => {
    const sides: { value: Side; label: string }[] = [
      { value: 'left', label: left },
      { value: 'right', label: right },
    ];
    return choice(sides, () => settings[key], (value) => set(key, value));
  };

  openOverlay((close) => {
    const done = el('button', { class: 'btn primary', type: 'button' }, 'Done');
    done.addEventListener('click', close);
    const counts = POOL_SIZES.map((count) => ({ value: count, label: count.toLocaleString('en-GB') }));
    const rows = sections({
      Game: [
        settingRow(
          'Puzzles per belt',
          `More adds new puzzles and keeps the ones you have. ${SIZE_LABELS[4]} ends at ${MOST_PUZZLES[4]}, so that no puzzle comes twice.`,
          choice(counts, () => settings.poolSize, (count) => set('poolSize', count)),
        ),
        toggle('allowSingleMark', 'Allow single pencil marks', 'A single digit you tap in stays a pencil mark.'),
        toggle('autoRemoveMarks', 'Tidy pencil marks', 'Holding a digit in as the answer takes it out of the marks in its row and column.'),
        toggle('instantCheck', 'Flag mistakes as you go', 'A digit twice in a row or column, or a full cage that misses its number.'),
        // Clear leads, because it is the one that takes something away.
        holdRow(
          settings,
          [['clearNeedsHold', 'Clear'], ['checkNeedsHold', 'Check'], ['hintNeedsHold', 'Hint'], ['undoNeedsHold', 'Undo'], ['marksNeedsHold', 'Marks']],
          () => app.settingsChanged(),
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
      ],
      Display: [
        settingRow('Theme', null, choice(THEMES, () => settings.theme, (theme) => app.setTheme(theme))),
        backgroundRow(settings, backgrounds, () => app.settingsChanged()),
        settingRow('Keypad side in landscape', 'When the keypad is beside the board.', side('landscapeSide', 'Left', 'Right')),
        settingRow('Keypad orientation', null, side('keypadSide', 'Numbers left', 'Numbers right')),
        settingRow('Highlight', null, several(['highlightLines', 'Row and column'], ['highlightCage', 'Cage'], ['highlightSameDigit', 'Same digit'])),
        toggle('showTimer', 'Show the timer', 'The clock keeps running either way.'),
        toggle('keepAwake', 'Keep the screen awake', 'While a puzzle is open.'),
      ],
    });
    return el('div', { class: 'panel' }, el('h2', {}, 'Settings'), rows, el('div', { class: 'panel-footer' }, done));
  });
}
