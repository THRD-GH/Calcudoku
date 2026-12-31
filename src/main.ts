import './style.css';
import { displayPuzzleId } from './core/types.ts';
import type { Puzzle, PuzzleId } from './core/types.ts';
import { callOff, getPuzzle, prepare } from './game/generate.ts';
import {
  MOST_UNFINISHED,
  dropGame,
  keepGame,
  loadSettings,
  numbersToPlay,
  recordFinish,
  saveSettings,
  unfinishedGame,
} from './game/storage.ts';
import type { Pool, UnfinishedGame } from './game/storage.ts';
import { backWith } from './kit/back.ts';
import { clear, el, setThemeColour } from './kit/dom.ts';
import { toast } from './kit/panels.ts';
import { askToKeep, whenNotStored } from './kit/stored.ts';
import { screenChanged } from './kit/taps.ts';
import { paintThemeToggles } from './kit/theme.ts';
import type { AppContext } from './ui/app-context.ts';
import { buildMenu } from './ui/menu.ts';
import { Play } from './ui/play.ts';
import { openSettings } from './ui/settings.ts';

const settings = loadSettings();
const root = document.getElementById('app')!;
let play: Play | null = null;
/** Whether the main page is up. */
let onMenu = true;

function showTheme(): void {
  document.documentElement.dataset.theme = settings.theme;
  setThemeColour(getComputedStyle(document.documentElement).getPropertyValue('--bg').trim());
  paintThemeToggles(settings);
}

/** Another page in place of the one that is up. */
function show(page: HTMLElement): void {
  clear(root);
  root.append(page);
  window.scrollTo(0, 0);
  screenChanged();
  settleBack();
}

// ------------------------------------------------------------------- puzzles

/**
 * Counts everything that leads to another page. A puzzle that is being made when the player
 * goes somewhere else has an older number by the time it is there, and is not opened.
 */
let turn = 0;

function leave(): number {
  play?.close();
  play = null;
  return ++turn;
}

/**
 * Most puzzles are made in the blink of an eye, and a page that is gone again at once is only
 * a flicker. The page to wait on is for those that take longer than this.
 */
const AT_ONCE_MS = 200;

async function open(id: PuzzleId): Promise<void> {
  const mine = leave();
  const begun = unfinishedGame(id);
  if (begun) return begin(id, begun.puzzle, begun);
  const slow = setTimeout(() => {
    onMenu = false;
    show(waiting(id));
  }, AT_ONCE_MS);
  const puzzle = await getPuzzle(id).finally(() => clearTimeout(slow));
  if (puzzle && mine === turn) begin(id, puzzle);
}

function waiting(id: PuzzleId): HTMLElement {
  const cancel = el('button', { class: 'btn', type: 'button' }, 'Cancel');
  cancel.addEventListener('click', () => app.goMenu());
  return el('div', { class: 'loading' }, el('div', { class: 'spinner', 'aria-hidden': 'true' }), el('p', {}, `Building ${displayPuzzleId(id)}…`), cancel);
}

function begin(id: PuzzleId, puzzle: Puzzle, saved?: UnfinishedGame): void {
  play = new Play(app, id, puzzle, saved ?? null);
  onMenu = false;
  show(play.node);
  next.set(poolKey(id), nextOf(id));
  void prepare(next.get(poolKey(id))!);
}

/** What each belt gives next. It is chosen while the puzzle before it is being played, and made in that time. */
const next = new Map<string, PuzzleId>();
const poolKey = ({ size, level }: Pool): string => `${size}-${level}`;

/** Any puzzle that this belt still has to give. */
function nextOf(pool: Pool): PuzzleId {
  const numbers = numbersToPlay(pool, settings.poolSize, play?.game.id);
  const chosen = next.get(poolKey(pool));
  // It may have been solved in another tab since, or be beyond the last number.
  if (chosen && numbers.includes(chosen.number)) return chosen;
  return { size: pool.size, level: pool.level, number: numbers[Math.floor(Math.random() * numbers.length)] };
}

const app: AppContext = {
  settings,
  setSize(size) {
    settings.size = size;
    saveSettings(settings);
    app.goMenu();
  },
  setTheme(theme) {
    settings.theme = theme;
    if (theme !== 'day') settings.darkTheme = theme;
    saveSettings(settings);
    showTheme();
  },
  setPoolSize(count) {
    settings.poolSize = count;
    saveSettings(settings);
    // It says on every belt how many are left.
    if (onMenu) app.goMenu();
  },
  goMenu() {
    leave();
    callOff();
    onMenu = true;
    show(buildMenu(app));
  },
  openSettings: () => openSettings(app),
  playNew(pool) {
    const id = nextOf(pool);
    next.delete(poolKey(pool));
    app.play(id);
  },
  play: (id) => void open(id),
  keep(game) {
    if (game.solved) return;
    // A puzzle that was only looked at leaves nothing behind.
    if (game.untouched) return dropGame(game.id);
    const gone = keepGame({ id: game.id, puzzle: game.puzzle, ...game.toSave() });
    if (gone) toast(`Only ${MOST_UNFINISHED} unfinished games are kept. The oldest, ${displayPuzzleId(gone.id)}, was removed.`, 5000);
  },
  finish(game) {
    recordFinish(game.id, game.time);
    dropGame(game.id);
  },
};

const settleBack = backWith({ pages: () => (onMenu ? 0 : 1), leave: () => app.goMenu() });
document.addEventListener('keydown', (e) => play?.onKey(e));
document.addEventListener('visibilitychange', () => {
  play?.seen(!document.hidden);
  if (play && document.hidden) app.keep(play.game);
});
addEventListener('pagehide', () => play && app.keep(play.game));

whenNotStored((words) => toast(words, 5000));
askToKeep();
showTheme();
app.goMenu();
