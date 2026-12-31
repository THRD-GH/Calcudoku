import './style.css';
import { POOL_SIZE, puzzleFor } from './core/puzzles.ts';
import { formatPuzzleId, isSize } from './core/types.ts';
import type { Level, PuzzleId, Size } from './core/types.ts';
import type { SavedGame } from './game/state.ts';
import { backWith } from './kit/back.ts';
import { clear, setThemeColour } from './kit/dom.ts';
import { read, write } from './kit/stored.ts';
import { screenChanged } from './kit/taps.ts';
import { paintThemeToggles, themeToggle } from './kit/theme.ts';
import type { Theme, ThemeSettings } from './kit/theme.ts';
import type { AppContext } from './ui/app-context.ts';
import { buildMenu } from './ui/menu.ts';
import { Play } from './ui/play.ts';

/*
 * What is stored here is for the time of trying the puzzles out. The finished game gets
 * the stores the other games have, under other names, and none of this is read then.
 */
const SETTINGS = 'kc:v1:trial:settings';
const keyOf = (id: PuzzleId): string => `kc:v1:trial:${formatPuzzleId(id)}`;

interface Kept extends SavedGame {
  solved: boolean;
}

interface Settings extends ThemeSettings {
  size: Size;
}

const settings: Settings = { theme: 'day', darkTheme: 'night', size: 4, ...read<Partial<Settings>>(SETTINGS, {}) };
if (!isSize(settings.size)) settings.size = 4;

const root = document.getElementById('app')!;
let play: Play | null = null;

const kept = (id: PuzzleId): Kept | null => read<Kept | null>(keyOf(id), null);

function showTheme(): void {
  document.documentElement.dataset.theme = settings.theme;
  setThemeColour(getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());
  paintThemeToggles(settings);
}

function chooseTheme(theme: Theme): void {
  settings.theme = theme;
  if (theme !== 'day') settings.darkTheme = theme;
  write(SETTINGS, settings);
  showTheme();
}

/** Another page in place of the one that is up. */
function show(page: HTMLElement): void {
  clear(root);
  root.append(page);
  window.scrollTo(0, 0);
  screenChanged();
  settleBack();
}

function open(id: PuzzleId): void {
  play?.close();
  const saved = kept(id);
  play = new Play(app, id, puzzleFor(id), saved?.solved ? null : saved);
  show(play.node);
}

const app: AppContext = {
  size: settings.size,
  setSize(size) {
    app.size = settings.size = size;
    write(SETTINGS, settings);
    app.goMenu();
  },
  goMenu() {
    play?.close();
    play = null;
    show(buildMenu(app));
  },
  playNext({ size, level, number = 0 }) {
    // Round once, from the one after this. When all are solved, simply the next one.
    const order = Array.from({ length: POOL_SIZE }, (_, i) => ((number + i) % POOL_SIZE) + 1);
    open({ size, level, number: order.find((n) => !kept({ size, level, number: n })?.solved) ?? order[0] });
  },
  solved: (size: Size, level: Level) =>
    Array.from({ length: POOL_SIZE }, (_, i) => kept({ size, level, number: i + 1 })).filter((it) => it?.solved).length,
  keep(game) {
    // A puzzle that was only looked at leaves nothing behind.
    const before = kept(game.id);
    if (!game.untouched || before) write(keyOf(game.id), { ...game.toSave(), solved: game.solved || (before?.solved ?? false) } satisfies Kept);
  },
  themeButton: () => themeToggle(() => settings, chooseTheme),
};

const settleBack = backWith({ pages: () => (play ? 1 : 0), leave: () => app.goMenu() });
document.addEventListener('keydown', (e) => play?.onKey(e));
document.addEventListener('visibilitychange', () => {
  play?.seen(!document.hidden);
  if (play && document.hidden) app.keep(play.game);
});
addEventListener('pagehide', () => play && app.keep(play.game));

showTheme();
app.goMenu();
