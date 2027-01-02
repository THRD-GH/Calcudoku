import './kit/updates.css';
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
  upToDate,
} from './game/storage.ts';
import type { Pool, UnfinishedGame } from './game/storage.ts';
import { backWith } from './kit/back.ts';
import { clear, el } from './kit/dom.ts';
import { showTheme, start } from './kit/page.ts';
import { toast } from './kit/panels.ts';
import { askToKeep, whenNotStored } from './kit/stored.ts';
import { screenChanged } from './kit/taps.ts';
import { paintThemeToggles } from './kit/theme.ts';
import { sayRemoved } from './kit/unfinished.ts';
import { registerServiceWorker } from './kit/updates.ts';
import type { AppContext } from './ui/app-context.ts';
import { applyBackground } from './ui/backgrounds.ts';
import { openHelp } from './ui/help.ts';
import { buildMenu } from './ui/menu.ts';
import { Play } from './ui/play.ts';
import { openSettings } from './ui/settings.ts';
import { buildStats } from './ui/stats.ts';

const settings = loadSettings();
const root = document.getElementById('app')!;
let play: Play | null = null;
/** The puzzle that was solved last. Until another one is opened, its board can be looked at again. */
let solved: Play | null = null;
/** The puzzle that Stats was opened from. Back leads to it again. */
let behind: Play | null = null;
/** Whether the main page is up. */
let onMenu = true;

/** What the settings say of every page: the colours, what is behind it, and the sides the keys are on. */
function wearSettings(): void {
  const { theme, keypadSide, landscapeSide } = settings;
  const page = document.documentElement;
  page.dataset.keypad = keypadSide;
  page.dataset.beside = landscapeSide;
  // Its colour for the bars of the browser is in the stylesheet, and can be read once the page wears it.
  page.dataset.theme = theme;
  showTheme(theme, getComputedStyle(page).getPropertyValue('--bg').trim());
  paintThemeToggles(settings);
  applyBackground(settings);
}

/** Another page in place of the one that is up. */
function show(page: HTMLElement): void {
  clear(root);
  root.append(page);
  window.scrollTo(0, 0);
  screenChanged();
  settleBack();
}

/** A page without a puzzle on it. Nothing has to be made for anybody then. `back` is the puzzle it was opened from. */
function showAway(build: (app: AppContext) => HTMLElement, back: Play | null = null): void {
  leave();
  callOff();
  behind = back;
  onMenu = build === buildMenu;
  show(build(app));
}

// ------------------------------------------------------------------- puzzles

/**
 * Counts everything that leads to another page. A puzzle that is being made when the player
 * goes somewhere else has an older number by the time it is there, and is not opened.
 */
let turn = 0;

function leave(): number {
  play?.close();
  if (play) solved = play.finished ? play : null;
  play = null;
  behind = null;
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

function showPlay(page: Play): void {
  play = page;
  onMenu = false;
  show(page.node);
  page.open();
}

/** A board that was up before, as it was left. */
function showAgain(board: Play | null): void {
  leave();
  if (board) showPlay(board);
}

function begin(id: PuzzleId, puzzle: Puzzle, saved?: UnfinishedGame): void {
  showPlay(new Play(app, id, puzzle, saved ?? null));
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
  settingsChanged() {
    saveSettings(settings);
    wearSettings();
    play?.wearSettings();
    refreshMenu();
  },
  setSize(size) {
    settings.size = size;
    saveSettings(settings);
    app.goMenu();
  },
  setTheme(theme) {
    settings.theme = theme;
    if (theme !== 'day') settings.darkTheme = theme;
    app.settingsChanged();
  },
  goMenu: () => showAway(buildMenu),
  goStats: () => showAway(buildStats, play),
  get fromPuzzle() {
    return behind !== null;
  },
  goBack() {
    const board = behind;
    if (!board) return app.goMenu();
    // Its game can have been thrown away in Stats, or played on in another tab.
    if (board.finished || upToDate(board.game)) showAgain(board);
    else app.play(board.game.id);
  },
  openHelp: () => openHelp(settings),
  openSettings: () => openSettings(app),
  playNew(pool) {
    const id = nextOf(pool);
    next.delete(poolKey(pool));
    app.play(id);
  },
  play: (id) => void open(id),
  get finishedBoard() {
    return solved?.game.id ?? null;
  },
  showFinished: () => showAgain(solved),
  keep(game) {
    if (game.solved) return;
    const gone = keepGame(game);
    if (gone) sayRemoved([displayPuzzleId(gone.id)], MOST_UNFINISHED);
  },
  keepTime(game) {
    if (upToDate(game)) app.keep(game);
  },
  finish(game) {
    recordFinish(game);
    dropGame(game.id);
  },
  beginAgain() {
    Object.assign(settings, loadSettings());
    wearSettings();
    app.goMenu();
  },
};

const settleBack = backWith({ pages: () => (onMenu ? 0 : behind ? 2 : 1), leave: () => app.goBack() });
document.addEventListener('keydown', (e) => play?.onKey(e));

// --------------------------------------------- other tabs, and a page that is away

/** The main page says how many puzzles are left, what is unfinished and which board is chosen. If any of it is different, it is made anew. */
function refreshMenu(): void {
  if (!onMenu) return;
  const fresh = buildMenu(app);
  if (!root.firstElementChild?.isEqualNode(fresh)) root.replaceChildren(fresh);
}

/** Something was stored in another tab, or this page has been away. */
function catchUp(): void {
  play?.takeIn();
  refreshMenu();
}

/** The page is out of sight, or there again. */
function seen(visible: boolean): void {
  if (visible) catchUp();
  play?.seen(visible);
  if (play && !visible) app.keepTime(play.game);
}

addEventListener('storage', catchUp);
document.addEventListener('visibilitychange', () => seen(!document.hidden));
// A browser can put the whole page away and bring it back, and not all of them call that hidden.
addEventListener('pagehide', () => seen(false));
addEventListener('pageshow', ({ persisted }) => {
  if (persisted) seen(true);
});

whenNotStored((words) => toast(words, 5000));
askToKeep();
start(() => {
  wearSettings();
  app.goMenu();
});
registerServiceWorker({ later: 'btn', reload: 'btn primary' });
