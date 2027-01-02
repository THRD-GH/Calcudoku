/**
 * What the game keeps on this device. All of it is under `kc:v1:`, because the DanDoku
 * games share one address, and none of them may touch what belongs to another.
 *
 * Everything is read again each time it is needed: the game may be open in another tab,
 * and that one has its own things to write down.
 */
import { MOST_PUZZLES, SIGNS, formatPuzzleId, isSize, parsePuzzleId } from '../core/types.ts';
import type { Cage, Puzzle, PuzzleId, Sign, Size } from '../core/types.ts';
import type { BackgroundSettings } from '../kit/backgrounds.ts';
import { daysWith } from '../kit/days.ts';
import { read, write } from '../kit/stored.ts';
import type { ThemeSettings } from '../kit/theme.ts';
import type { Game, SavedGame } from './state.ts';

const KEY = {
  settings: 'kc:v1:settings',
  history: 'kc:v1:history',
  days: 'kc:v1:days',
  save: 'kc:v1:save',
} as const;

/** One belt on one board. */
export type Pool = Omit<PuzzleId, 'number'>;

const samePool = (a: Pool, b: Pool): boolean => a.size === b.size && a.level === b.level;
const samePuzzle = (a: PuzzleId, b: PuzzleId): boolean => samePool(a, b) && a.number === b.number;

// ------------------------------------------------------------------ settings

/** Every number makes a puzzle, so a belt has as many as the player asks for. It starts with the first of these. */
export const POOL_SIZES = [500, 1000, 2500, 5000];

/** The tools that go off only when they are held, so that a stray tap does nothing. Undo speaks for Redo as well. */
export interface HoldSettings {
  marksNeedsHold: boolean;
  checkNeedsHold: boolean;
  hintNeedsHold: boolean;
  undoNeedsHold: boolean;
  clearNeedsHold: boolean;
}

/** What stands out because of the cell that is picked. */
export interface HighlightSettings {
  highlightLines: boolean;
  highlightCage: boolean;
  highlightSameDigit: boolean;
}

export type Side = 'left' | 'right';
const isSide = (side: unknown): side is Side => side === 'left' || side === 'right';

export interface Settings extends ThemeSettings, BackgroundSettings, HoldSettings, HighlightSettings {
  /** The board that is chosen on the main page. */
  size: Size;
  /** How many puzzles each belt has on each board, where the board has that many. */
  poolSize: number;
  /** A digit that is tapped into an empty cell stays a pencil mark, and is not its answer. */
  allowSingleMark: boolean;
  /** An answer that is held in goes from the marks of its row and column. */
  autoRemoveMarks: boolean;
  /** What breaks a rule is marked at once, without Check. */
  instantCheck: boolean;
  /** The sets of digits that fit the cage are listed beside the board. */
  showTable: boolean;
  /** The side of the keys that the numbers are on. The tools are on the other. */
  keypadSide: Side;
  /** The side of the board that the keys are on, when they are beside it. */
  landscapeSide: Side;
  showTimer: boolean;
  /** Whether the screen stays on while a puzzle is being played. */
  keepAwake: boolean;
}

export function loadSettings(): Settings {
  const first: Settings = {
    theme: 'day',
    darkTheme: 'night',
    background: 'none',
    backgroundDim: 0.55,
    size: 4,
    poolSize: POOL_SIZES[0],
    allowSingleMark: false,
    autoRemoveMarks: true,
    instantCheck: false,
    showTable: false,
    marksNeedsHold: true,
    checkNeedsHold: true,
    hintNeedsHold: false,
    undoNeedsHold: false,
    clearNeedsHold: true,
    highlightLines: true,
    highlightCage: true,
    highlightSameDigit: true,
    keypadSide: 'left',
    landscapeSide: 'right',
    showTimer: true,
    keepAwake: true,
  };
  const settings = { ...first, ...read<Partial<Settings> | null>(KEY.settings, null) };
  if (!isSize(settings.size)) settings.size = first.size;
  if (!POOL_SIZES.includes(settings.poolSize)) settings.poolSize = first.poolSize;
  if (!isSide(settings.keypadSide)) settings.keypadSide = first.keypadSide;
  if (!isSide(settings.landscapeSide)) settings.landscapeSide = first.landscapeSide;
  const dim = settings.backgroundDim;
  if (!Number.isFinite(dim) || dim < 0 || dim > 1) settings.backgroundDim = first.backgroundDim;
  return settings;
}

export const saveSettings = (settings: Settings): void => void write(KEY.settings, settings);

// ------------------------------------------------------------- solved puzzles

export interface PuzzleRecord {
  finished: true;
  /** The best time, when that was, and the hints and checks it took. */
  bestMs: number;
  bestAt: number;
  hints: number;
  checks: number;
  /** The hints and checks of every time it was solved. */
  allHints: number;
  allChecks: number;
}

/** Every puzzle that has been solved, by its name. */
export type History = Record<string, PuzzleRecord>;

/** Nothing was counted in the first records. */
const NOT_COUNTED = { hints: 0, checks: 0, allHints: 0, allChecks: 0 };

/** What is stored can be damaged. A record that lacks a number is left out, so that the others can still be added up. */
export function loadHistory(): History {
  const stored = Object.entries(read<Record<string, PuzzleRecord | null> | null>(KEY.history, null) ?? {});
  const records = stored.map(([key, record]): [string, PuzzleRecord] => [key, { ...NOT_COUNTED, ...record! }]);
  const isWhole = ({ bestMs, bestAt, hints, checks, allHints, allChecks }: PuzzleRecord): boolean => [bestMs, bestAt, hints, checks, allHints, allChecks].every(Number.isFinite);
  return Object.fromEntries(records.filter(([, record]) => isWhole(record)));
}

/** The days on which a puzzle was solved, and how many of them there are in a row. */
const { loadDays, rememberDay, replaceDays, streak } = daysWith(KEY.days, () => Object.values(loadHistory()).map(({ bestAt }) => bestAt));
export { streak };

/** This puzzle was solved. The better of two times is kept, with the hints and checks it took. */
export function recordFinish({ id, time, hints, checks }: Pick<Game, 'id' | 'time' | 'hints' | 'checks'>, now = Date.now()): void {
  rememberDay(now);
  const history = loadHistory();
  const key = formatPuzzleId(id);
  const before: PuzzleRecord | undefined = history[key];
  const best = before && before.bestMs <= time ? before : { bestMs: time, bestAt: now, hints, checks };
  const allHints = (before?.allHints ?? 0) + hints;
  const allChecks = (before?.allChecks ?? 0) + checks;
  write(KEY.history, { ...history, [key]: { ...best, finished: true, allHints, allChecks } satisfies PuzzleRecord });
}

/** Forget the times of one belt on one board. All its puzzles are new again. */
export function resetPool(pool: Pool): void {
  const others = Object.entries(loadHistory()).filter(([key]) => {
    const id = parsePuzzleId(key);
    return !id || !samePool(id, pool);
  });
  write(KEY.history, Object.fromEntries(others));
}

// ----------------------------------------------------------- unfinished games

export interface UnfinishedGame extends SavedGame {
  id: PuzzleId;
  /** With the puzzle in it, nobody has to wait to go on with a game. */
  puzzle: Puzzle;
}

/** So many are kept. */
export const MOST_UNFINISHED = 12;

/** A whole number for each cell of the board. */
const forEachCell = (numbers: unknown, size: Size, least: number, most: number): boolean =>
  Array.isArray(numbers) && numbers.length === size ** 2 && numbers.every((n) => Number.isInteger(n) && n >= least && n <= most);

/**
 * What is stored can be damaged, and a backup is a file that anybody can edit. A game that
 * could not be opened is left out, so that it does not get in the way of the others.
 */
function isWhole(game: Partial<UnfinishedGame> | null): boolean {
  const { id, puzzle, values, marks, elapsedMs, savedAt, hints = 0, checks = 0 } = game ?? {};
  if (!id || !parsePuzzleId(formatPuzzleId(id)) || puzzle?.size !== id.size || !Array.isArray(puzzle.cages)) return false;
  const cages: (Partial<Cage> | null)[] = puzzle.cages;
  const inCages = cages.flatMap((cage) => cage?.cells ?? []).sort((a, b) => a - b);
  return (
    [elapsedMs, savedAt, hints, checks].every(Number.isFinite) &&
    forEachCell(puzzle.solution, id.size, 1, id.size) &&
    forEachCell(values, id.size, 0, id.size) &&
    forEachCell(marks, id.size, 0, 2 ** id.size - 1) &&
    // Every cell in one cage, and every cage with what it has to make.
    inCages.length === id.size ** 2 &&
    inCages.every((cell, i) => cell === i) &&
    cages.every((cage) => Array.isArray(cage?.cells) && cage.cells.length > 0 && SIGNS.includes(cage.sign as Sign) && Number.isInteger(cage.target))
  );
}

/** The games that were left before they were solved, the latest first. */
export function unfinishedGames(): UnfinishedGame[] {
  const stored = read<Record<string, UnfinishedGame> | null>(KEY.save, null) ?? {};
  return Object.values(stored).filter(isWhole).sort((a, b) => b.savedAt - a.savedAt);
}

export const unfinishedGame = (id: PuzzleId): UnfinishedGame | undefined => unfinishedGames().find((game) => samePuzzle(game.id, id));

const keepAll = (games: UnfinishedGame[]): boolean => write(KEY.save, Object.fromEntries(games.map((game) => [formatPuzzleId(game.id), game])));

/**
 * Write down how a puzzle stands. One that was only looked at leaves nothing behind. If there
 * are too many the oldest has to go, and it is the one returned.
 */
export function keepGame(game: Game, now = Date.now()): UnfinishedGame | undefined {
  const { id, puzzle } = game;
  if (game.untouched) {
    dropGame(id);
    game.savedAt = null;
    return undefined;
  }
  const all: UnfinishedGame[] = [{ id, puzzle, ...game.toSave(now) }, ...unfinishedGames().filter((other) => !samePuzzle(other.id, id))];
  if (!keepAll(all.slice(0, MOST_UNFINISHED))) return undefined;
  game.savedAt = now;
  return all[MOST_UNFINISHED];
}

/**
 * Whether the stored copy of a game is the one it knows. If it is not, the puzzle was played
 * on in another tab, or solved or thrown away.
 */
export const upToDate = (game: Game): boolean => (unfinishedGame(game.id)?.savedAt ?? null) === game.savedAt;

/** It is solved, or thrown away. */
export function dropGame(gone: PuzzleId): void {
  const all = unfinishedGames();
  const left = all.filter(({ id }) => !samePuzzle(id, gone));
  if (left.length < all.length) keepAll(left);
}

// --------------------------------------------------------- what is left to play

/** How many puzzles a belt has on this board: what the player asked for, or all there are. */
export const puzzlesOn = (size: Size, poolSize: number): number => Math.min(poolSize, MOST_PUZZLES[size]);

/** How many of a belt's puzzles have been solved. */
export function solvedIn(pool: Pool, poolSize: number): number {
  const history = loadHistory();
  const last = puzzlesOn(pool.size, poolSize);
  let solved = 0;
  for (let number = 1; number <= last; number++) if (history[formatPuzzleId({ ...pool, number })]) solved++;
  return solved;
}

/**
 * The numbers that a belt can give as a new puzzle: all that are neither solved nor begun,
 * nor the one on the screen. If there are none, those that were begun, and if there are none
 * of these either, all of them once more.
 */
export function numbersToPlay(pool: Pool, poolSize: number, onScreen?: PuzzleId): number[] {
  const history = loadHistory();
  const taken = unfinishedGames().map(({ id }) => id).concat(onScreen ?? []);
  const begun = new Set(taken.filter((id) => samePool(id, pool)).map(({ number }) => number));
  const all = Array.from({ length: puzzlesOn(pool.size, poolSize) }, (_, i) => i + 1);
  const unsolved = all.filter((number) => !history[formatPuzzleId({ ...pool, number })]);
  const fresh = unsolved.filter((number) => !begun.has(number));
  return [fresh, unsolved, all].find((numbers) => numbers.length > 0)!;
}

// ------------------------------------------------------------------- a backup

/** Everything there is, for a file that the player keeps. It is built like those of the other DanDoku games. */
export const makeBackup = () => ({
  app: 'calcudoku',
  version: 1,
  exportedAt: new Date().toISOString(),
  settings: loadSettings(),
  history: loadHistory(),
  days: loadDays(),
  saves: unfinishedGames(),
});

/**
 * Put what is in a backup in the place of what is here, and count it. Nothing is written
 * before the file has turned out to be one that can be read.
 */
export function restoreBackup(data: unknown): { history: number; saves: number; damaged: number } {
  const { version, settings, history, days, saves } = data as Partial<ReturnType<typeof makeBackup>>;
  if (version !== 1) throw new Error('That backup is from another version of Calcudoku.');
  if (!history || typeof history !== 'object' || Array.isArray(history)) throw new Error('That backup is damaged.');
  const games = Array.isArray(saves) ? saves : [];
  const whole = games.filter(isWhole);
  if (settings) write(KEY.settings, settings);
  write(KEY.history, history);
  replaceDays(days);
  keepAll(whole);
  // Counted from what is there now, so that nothing is promised that the browser has not stored.
  return { history: Object.keys(loadHistory()).length, saves: unfinishedGames().length, damaged: games.length - whole.length };
}
