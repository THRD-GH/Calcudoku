/** What is kept on the device: settings, solved puzzles and unfinished games, and what is left to play. */
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import type { Level, Puzzle, PuzzleId, Size } from '../src/core/types.ts';
import { solvedPuzzles, statsOf } from '../src/game/stats.ts';
import {
  MOST_UNFINISHED,
  POOL_SIZES,
  dropGame,
  keepGame,
  loadHistory,
  loadSettings,
  numbersToPlay,
  puzzlesOn,
  recordFinish,
  resetPool,
  saveSettings,
  solvedIn,
  streak,
  unfinishedGame,
  unfinishedGames,
} from '../src/game/storage.ts';

const kept = new Map<string, string>();
globalThis.localStorage = {
  getItem: (key: string) => kept.get(key) ?? null,
  setItem: (key: string, value: string) => void kept.set(key, value),
  removeItem: (key: string) => void kept.delete(key),
} as Storage;
beforeEach(() => kept.clear());

const id = (number: number, size: Size = 4, level: Level = 1): PuzzleId => ({ size, level, number });
const solve = (id: PuzzleId, time: number, { at = 1, hints = 0, checks = 0 } = {}): void => recordFinish({ id, time, hints, checks }, at);
const game = (of: PuzzleId) => {
  const cells = Array.from({ length: of.size ** 2 }, () => 0);
  const puzzle: Puzzle = { ...of, solution: cells.map(() => 1), cages: [] };
  return { id: of, puzzle, values: cells, marks: cells, elapsedMs: 1000 };
};

test('settings start with 500 puzzles for each belt, and come back as they were kept', () => {
  assert.equal(loadSettings().poolSize, 500);
  saveSettings({ ...loadSettings(), size: 7, poolSize: 2500, theme: 'contrast' });
  const { size, poolSize, theme } = loadSettings();
  assert.deepEqual([size, poolSize, theme], [7, 2500, 'contrast']);
  kept.set('kc:v1:settings', '{"size":12,"poolSize":1000000}');
  assert.deepEqual([loadSettings().size, loadSettings().poolSize], [4, POOL_SIZES[0]]);
  kept.set('kc:v1:settings', 'not a word of sense');
  assert.equal(loadSettings().poolSize, 500);
});

test('the better time of a puzzle is kept with its hints and checks, and those of every time are added up', () => {
  solve(id(3), 60_000, { at: 1, hints: 2 });
  solve(id(3), 90_000, { at: 2, hints: 1, checks: 3 });
  assert.deepEqual(loadHistory(), { '4-1-3': { finished: true, bestMs: 60_000, bestAt: 1, hints: 2, checks: 0, allHints: 3, allChecks: 3 } });
  solve(id(3), 45_000, { at: 3, checks: 1 });
  assert.deepEqual(loadHistory(), { '4-1-3': { finished: true, bestMs: 45_000, bestAt: 3, hints: 0, checks: 1, allHints: 3, allChecks: 4 } });
});

test('the first records, which counted no hints, are read, and damaged ones are left out', () => {
  const first = { finished: true, bestMs: 60_000, bestAt: 1 };
  kept.set('kc:v1:history', JSON.stringify({ '4-1-3': first, '4-1-4': null, '4-1-5': { finished: true }, '4-1-6': 7, '4-1-7': { ...first, bestMs: 'x' }, 'not a name': first }));
  assert.deepEqual(solvedPuzzles(), [{ ...first, id: id(3), hints: 0, checks: 0, allHints: 0, allChecks: 0 }]);
  assert.equal(solvedIn({ size: 4, level: 1 }, 500), 1);
  solve(id(3), 70_000, { hints: 2 });
  assert.deepEqual(statsOf(solvedPuzzles()), { best: solvedPuzzles()[0], averageMs: 60_000, hints: 2, checks: 0 });
});

test('the solved puzzles come the latest first, with the best time, the average and all the help', () => {
  assert.deepEqual(solvedPuzzles(), []);
  solve(id(3), 60_000, { at: 20, hints: 2 });
  solve(id(9, 7, 6), 30_000, { at: 40, checks: 1 });
  solve(id(1, 5, 2), 90_000, { at: 30, hints: 1, checks: 4 });
  solve(id(1, 5, 2), 99_000, { at: 50, hints: 1, checks: 2 });
  const all = solvedPuzzles();
  assert.deepEqual(all.map((puzzle) => puzzle.id), [id(9, 7, 6), id(1, 5, 2), id(3)]);
  const { best, averageMs, hints, checks } = statsOf(all);
  assert.deepEqual([best.id, averageMs, hints, checks], [id(9, 7, 6), 60_000, 4, 7]);
});

test('a belt that is reset is new again, and nothing else is', () => {
  const pool = { size: 5, level: 2 } as const;
  for (const other of [id(1), id(1, 5, 3), id(1, 6, 2)]) solve(other, 1000);
  for (const number of [1, 2, 800]) solve({ ...pool, number }, 1000);
  keepGame(game({ ...pool, number: 4 }));
  resetPool(pool);
  assert.deepEqual(solvedPuzzles().map((puzzle) => puzzle.id), [id(1), id(1, 5, 3), id(1, 6, 2)]);
  assert.deepEqual(numbersToPlay(pool, 5), [1, 2, 3, 5]);
  assert.equal(unfinishedGames().length, 1);
});

test('a day counts for the streak when something was solved on it, whatever becomes of the time', () => {
  const today = new Date(2027, 0, 20, 20).getTime();
  const daysAgo = (days: number): number => new Date(2027, 0, 20 - days, 9).getTime();
  assert.equal(streak(today), 0);
  kept.set('kc:v1:history', JSON.stringify({ '4-1-3': { finished: true, bestMs: 60_000, bestAt: daysAgo(3) } }));
  solve(id(3), 50_000, { at: daysAgo(2) });
  solve(id(3), 90_000, { at: daysAgo(1) });
  assert.equal(streak(today), 3);
  solve(id(4), 90_000, { at: today });
  resetPool({ size: 4, level: 1 });
  assert.equal(streak(today), 4);
  assert.equal(streak(new Date(2027, 0, 22, 8).getTime()), 0);
});

test('a game goes on from where it was left, and the oldest of too many goes', () => {
  for (let number = 1; number <= MOST_UNFINISHED; number++) assert.equal(keepGame(game(id(number)), number), undefined);
  // The first one again, so that the second is the oldest now.
  assert.equal(keepGame({ ...game(id(1)), elapsedMs: 5000 }, 50), undefined);
  assert.equal(keepGame(game(id(99)), 60)?.id.number, 2);
  assert.deepEqual(unfinishedGames().map((it) => it.id.number), [99, 1, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3]);
  assert.equal(unfinishedGame(id(1))?.elapsedMs, 5000);
  dropGame(id(1));
  assert.equal(unfinishedGame(id(1)), undefined);
  assert.equal(unfinishedGames().length, MOST_UNFINISHED - 1);
});

test('a damaged game is left out, and the others open', () => {
  keepGame(game(id(1)));
  const stored = JSON.parse(kept.get('kc:v1:save')!);
  const { puzzle, ...bare } = game(id(3));
  kept.set('kc:v1:save', JSON.stringify({ ...stored, a: null, b: 7, c: bare, d: { ...game(id(4)), values: [1] }, e: { ...game(id(5)), id: { size: 9 } } }));
  assert.deepEqual(unfinishedGames().map((it) => it.id.number), [1]);
  for (const broken of ['null', '[]', '3', '{']) {
    kept.set('kc:v1:save', broken);
    kept.set('kc:v1:history', broken);
    assert.deepEqual(unfinishedGames(), []);
    assert.equal(solvedIn({ size: 4, level: 1 }, 500), 0);
  }
});

test('a belt gives what is neither solved nor begun, for as long as there is something', () => {
  const belt = { size: 5, level: 2 } as const;
  const left = (onScreen?: PuzzleId): number[] => numbersToPlay(belt, 5, onScreen);
  assert.deepEqual(left(), [1, 2, 3, 4, 5]);
  solve({ ...belt, number: 2 }, 1000);
  solve(id(3), 1000);
  keepGame(game({ ...belt, number: 4 }));
  keepGame(game(id(5)));
  assert.equal(solvedIn(belt, 5), 1);
  assert.deepEqual(left(), [1, 3, 5]);
  assert.deepEqual(left({ ...belt, number: 1 }), [3, 5]);
  assert.deepEqual(left(id(1)), [1, 3, 5]);
  for (const number of [1, 3, 5]) solve({ ...belt, number }, 1000);
  assert.deepEqual(left(), [4]);
  solve({ ...belt, number: 4 }, 1000);
  assert.deepEqual(left(), [1, 2, 3, 4, 5]);
  assert.equal(solvedIn(belt, 5), 5);
  assert.equal(solvedIn(belt, 3), 3);
});

test('a belt on 4×4 ends where puzzles would come twice', () => {
  assert.deepEqual(POOL_SIZES.map((count) => puzzlesOn(4, count)), [500, 576, 576, 576]);
  assert.deepEqual(POOL_SIZES.map((count) => puzzlesOn(5, count)), POOL_SIZES);
  const numbers = numbersToPlay({ size: 4, level: 5 }, 5000);
  assert.deepEqual([numbers.length, numbers.at(-1)], [576, 576]);
});
