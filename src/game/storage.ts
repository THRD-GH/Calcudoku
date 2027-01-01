/**
 * What the game keeps on this device. All of it is under `kc:v1:`, because the DanDoku
 * games share one address, and none of them may touch what belongs to another.
 *
 * Everything is read again each time it is needed: the game may be open in another tab,
 * and that one has its own things to write down.
 */
import { MOST_PUZZLES, formatPuzzleId, isSize, parsePuzzleId } from '../core/types.ts';
import type { Puzzle, PuzzleId, Size } from '../core/types.ts';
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

export interface Settings extends ThemeSettings {
  /** The board that is chosen on the main page. */
  size: Size;
  /** How many puzzles each belt has on each board, where the board has that many. */
  poolSize: number;
}

export function loadSettings(): Settings {
  const first: Settings = { theme: 'day', darkTheme: 'night', size: 4, poolSize: POOL_SIZES[0] };
  const settings = { ...first, ...read<Partial<Settings> | null>(KEY.settings, null) };
  if (!isSize(settings.size)) settings.size = first.size;
  if (!POOL_SIZES.includes(settings.poolSize)) settings.poolSize = first.poolSize;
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

/** What is stored can be damaged. A record without its time is left out, so that the others can still be added up. */
export function loadHistory(): History {
  const stored = Object.entries(read<Record<string, PuzzleRecord | null> | null>(KEY.history, null) ?? {});
  const whole = stored.filter(([, record]) => [record?.bestMs, record?.bestAt].every(Number.isFinite));
  return Object.fromEntries(whole.map(([key, record]) => [key, { ...NOT_COUNTED, ...record! }]));
}

/** The days on which a puzzle was solved, and how many of them there are in a row. */
const { rememberDay, streak } = daysWith(KEY.days, () => Object.values(loadHistory()).map(({ bestAt }) => bestAt));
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
  savedAt: number;
}

/** So many are kept. */
export const MOST_UNFINISHED = 12;

/** What is stored can be damaged. A game that is not all there must not stop the others from opening. */
function isWhole(game: Partial<UnfinishedGame> | null): boolean {
  const { id, puzzle, values, marks } = game ?? {};
  if (!id || !isSize(id.size) || !Array.isArray(puzzle?.cages)) return false;
  return [puzzle.solution, values, marks].every((list) => Array.isArray(list) && list.length === id.size ** 2);
}

/** The games that were left before they were solved, the latest first. */
export function unfinishedGames(): UnfinishedGame[] {
  const stored = read<Record<string, UnfinishedGame> | null>(KEY.save, null) ?? {};
  return Object.values(stored).filter(isWhole).sort((a, b) => b.savedAt - a.savedAt);
}

export const unfinishedGame = (id: PuzzleId): UnfinishedGame | undefined => unfinishedGames().find((game) => samePuzzle(game.id, id));

const keepAll = (games: UnfinishedGame[]): boolean => write(KEY.save, Object.fromEntries(games.map((game) => [formatPuzzleId(game.id), game])));

/** Keep a game as it is now. If there are too many the oldest has to go, and it is the one returned. */
export function keepGame(game: Omit<UnfinishedGame, 'savedAt'>, now = Date.now()): UnfinishedGame | undefined {
  const all = [{ ...game, savedAt: now }, ...unfinishedGames().filter(({ id }) => !samePuzzle(id, game.id))];
  return keepAll(all.slice(0, MOST_UNFINISHED)) ? all[MOST_UNFINISHED] : undefined;
}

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
