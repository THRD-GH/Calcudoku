/** What is kept on the device: settings, solved puzzles and unfinished games, what is left to play, and a backup of it all. */
import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { puzzleFor } from '../src/core/generator.ts';
import type { Level, PuzzleId, Size } from '../src/core/types.ts';
import { Game } from '../src/game/state.ts';
import { solvedPuzzles, statsOf } from '../src/game/stats.ts';
import {
  MOST_UNFINISHED,
  POOL_SIZES,
  dropGame,
  keepGame,
  loadHistory,
  loadSettings,
  makeBackup,
  numbersToPlay,
  puzzlesOn,
  recordFinish,
  resetPool,
  restoreBackup,
  saveSettings,
  solvedIn,
  streak,
  unfinishedGame,
  unfinishedGames,
  upToDate,
} from '../src/game/storage.ts';

const kept = new Map<string, string>();
let full = false;
globalThis.localStorage = {
  getItem: (key: string) => kept.get(key) ?? null,
  setItem(key: string, value: string) {
    if (full) throw new Error('no room');
    kept.set(key, value);
  },
  removeItem: (key: string) => void kept.delete(key),
} as Storage;
beforeEach(() => {
  kept.clear();
  full = false;
});

const id = (number: number, size: Size = 4, level: Level = 1): PuzzleId => ({ size, level, number });
const solve = (id: PuzzleId, time: number, { at = 1, hints = 0, checks = 0 } = {}): void => recordFinish({ id, time, hints, checks }, at);
/** A game with a digit in it. Its puzzle is the first white one, whatever the number says. */
const game = (of: PuzzleId): Game => {
  const begun = new Game(of, puzzleFor({ size: of.size, level: 1, number: 1 }));
  begun.tapDigit(0, 1);
  return begun;
};
/** The same game as another tab opens it. */
const inAnotherTab = ({ id, puzzle }: Game): Game => new Game(id, puzzle, unfinishedGame(id));

test('settings start with 500 puzzles for each belt, and come back as they were kept', () => {
  assert.equal(loadSettings().poolSize, 500);
  saveSettings({ ...loadSettings(), size: 7, poolSize: 2500, theme: 'contrast' });
  const { size, poolSize, theme, keepAwake } = loadSettings();
  assert.deepEqual([size, poolSize, theme, keepAwake], [7, 2500, 'contrast', true]);
  kept.set('kc:v1:settings', '{"size":12,"poolSize":1000000}');
  assert.deepEqual([loadSettings().size, loadSettings().poolSize], [4, POOL_SIZES[0]]);
  kept.set('kc:v1:settings', 'not a word of sense');
  assert.equal(loadSettings().poolSize, 500);
});

test('Marks, Check and Clear have to be held at first, as in the other games, and each can be changed', () => {
  const held = (): string[] => Object.entries(loadSettings()).flatMap(([name, on]) => (on === true && name.endsWith('NeedsHold') ? [name.slice(0, -9)] : []));
  assert.deepEqual(held(), ['marks', 'check', 'clear']);
  // Kept by a version that had no such choice.
  kept.set('kc:v1:settings', '{"theme":"night","darkTheme":"night","size":6,"poolSize":500,"keepAwake":true}');
  assert.deepEqual(held().sort(), ['check', 'clear', 'marks']);
  saveSettings({ ...loadSettings(), checkNeedsHold: false, hintNeedsHold: true });
  assert.deepEqual(held().sort(), ['clear', 'hint', 'marks']);
});

test('what a version before had no choice for starts as it was then, and what makes no sense starts again', () => {
  const extras = () => {
    const { background, backgroundDim, allowSingleMark, autoRemoveMarks, instantCheck, highlightLines, highlightCage, highlightSameDigit, keypadSide, landscapeSide, showTimer, showTable } = loadSettings();
    return [background, backgroundDim, allowSingleMark, autoRemoveMarks, instantCheck, highlightLines, highlightCage, highlightSameDigit, keypadSide, landscapeSide, showTimer, showTable];
  };
  const first = ['none', 0.55, false, true, false, true, true, true, 'left', 'right', true, false];
  assert.deepEqual(extras(), first);
  kept.set('kc:v1:settings', '{"theme":"night","darkTheme":"night","size":6,"poolSize":500,"keepAwake":true,"marksNeedsHold":false}');
  assert.deepEqual([...extras(), loadSettings().size, loadSettings().marksNeedsHold], [...first, 6, false]);
  kept.set('kc:v1:settings', '{"keypadSide":"up","landscapeSide":7,"backgroundDim":"dark"}');
  assert.deepEqual(extras(), first);
  for (const dim of [-1, 1.5, null]) {
    kept.set('kc:v1:settings', JSON.stringify({ backgroundDim: dim }));
    assert.equal(loadSettings().backgroundDim, 0.55);
  }
  const other = { background: 'washi', backgroundDim: 0, allowSingleMark: true, autoRemoveMarks: false, instantCheck: true, highlightLines: false, highlightCage: false, highlightSameDigit: false, keypadSide: 'right', landscapeSide: 'left', showTimer: false, showTable: true } as const;
  saveSettings({ ...loadSettings(), ...other });
  assert.deepEqual(extras(), Object.values(other));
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
  kept.set('kc:v1:history', JSON.stringify({ '4-1-3': first, '4-1-4': null, '4-1-5': { finished: true }, '4-1-6': 7, '4-1-7': { ...first, bestMs: 'x' }, '4-1-8': { ...first, allHints: 'x' }, 'not a name': first }));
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
  const first = inAnotherTab(game(id(1)));
  first.tapDigit(5, 3);
  assert.equal(keepGame(first, 50), undefined);
  assert.equal(keepGame(game(id(99)), 60)?.id.number, 2);
  assert.deepEqual(unfinishedGames().map((it) => it.id.number), [99, 1, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3]);
  assert.deepEqual([unfinishedGame(id(1))?.values[0], unfinishedGame(id(1))?.values[5]], [1, 3]);
  dropGame(id(1));
  assert.equal(unfinishedGame(id(1)), undefined);
  assert.equal(unfinishedGames().length, MOST_UNFINISHED - 1);
});

test('a puzzle that was only looked at leaves nothing behind, nor does one that was emptied again', () => {
  const looked = new Game(id(1), game(id(1)).puzzle);
  keepGame(looked, 1);
  assert.deepEqual([unfinishedGames().length, looked.savedAt], [0, null]);
  const emptied = game(id(1));
  keepGame(emptied, 2);
  assert.deepEqual([unfinishedGames().length, emptied.savedAt], [1, 2]);
  emptied.undo();
  keepGame(emptied, 3);
  assert.deepEqual([unfinishedGames().length, emptied.savedAt], [0, null]);
});

test('a game knows when another tab has gone on with it, or has solved it', () => {
  const here = game(id(1));
  assert.ok(upToDate(here));
  keepGame(here, 1);
  const there = inAnotherTab(here);
  assert.ok(upToDate(here) && upToDate(there));
  there.tapDigit(5, 3);
  keepGame(there, 2);
  assert.ok(!upToDate(here) && upToDate(there));
  here.goOnFrom(unfinishedGame(id(1))!);
  assert.ok(upToDate(here));
  dropGame(id(1));
  assert.ok(!upToDate(here));
  // One that is open and empty here, and begun there.
  const looked = new Game(id(2), here.puzzle);
  assert.ok(upToDate(looked));
  keepGame(game(id(2)), 3);
  assert.ok(!upToDate(looked));
});

test('if there is no room, the game is still up to date, and is stored whole once there is', () => {
  const begun = game(id(1));
  keepGame(begun, 1);
  full = true;
  begun.tapDigit(5, 3);
  assert.equal(keepGame(begun, 2), undefined);
  assert.deepEqual([begun.savedAt, upToDate(begun), unfinishedGame(id(1))?.values[5]], [1, true, 0]);
  full = false;
  keepGame(begun, 3);
  assert.deepEqual([begun.savedAt, unfinishedGame(id(1))?.values[5]], [3, 3]);
});

test('a damaged game is left out, and the others open', () => {
  keepGame(game(id(1)), 1);
  const [whole] = unfinishedGames();
  const { puzzle, values, marks } = whole;
  const withCages = (cages: unknown) => ({ ...whole, puzzle: { ...puzzle, cages } });
  const [first, second, ...others] = puzzle.cages;
  const damaged = {
    nothing: null,
    'a number': 7,
    'no name': { ...whole, id: undefined },
    'a board there is not': { ...whole, id: { ...whole.id, size: 9 } },
    'a number there is not': { ...whole, id: { ...whole.id, number: 577 } },
    'the puzzle of another board': { ...whole, id: { ...whole.id, size: 5 } },
    'no puzzle': { ...whole, puzzle: undefined },
    'no solution': { ...whole, puzzle: { ...puzzle, solution: undefined } },
    'a hole in the solution': { ...whole, puzzle: { ...puzzle, solution: puzzle.solution.with(3, 0) } },
    'too few digits': { ...whole, values: [1] },
    'a digit there is not': { ...whole, values: values.with(3, 5) },
    'a mark there is not': { ...whole, marks: marks.with(3, 16) },
    'no time': { ...whole, elapsedMs: null },
    'no date': { ...whole, savedAt: undefined },
    'half a hint': { ...whole, hints: 'x' },
    'no cages': withCages(undefined),
    'a cell without a cage': withCages([second, ...others]),
    'the last cell without a cage': withCages(puzzle.cages.map((cage) => ({ ...cage, cells: cage.cells.filter((cell) => cell !== 15) }))),
    'a cell in two cages': withCages([first, ...puzzle.cages]),
    'a cage without cells': withCages([{ ...first, cells: [] }, ...puzzle.cages]),
    'a cage that is nothing': withCages([null, ...puzzle.cages]),
    'cells that are no list': withCages(puzzle.solution.map((_, cells) => ({ ...first, cells }))),
    'a cage without a sign': withCages([{ ...first, sign: '?' }, second, ...others]),
    'a cage without a number': withCages([{ ...first, target: null }, second, ...others]),
  };
  for (const [what, it] of Object.entries(damaged)) {
    kept.set('kc:v1:save', JSON.stringify({ a: it, b: whole }));
    assert.deepEqual(unfinishedGames(), [whole], what);
  }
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

test('a backup has everything in it, and brings it back', () => {
  const everything = () => Object.fromEntries([...kept].map(([key, value]) => [key, JSON.parse(value)]));
  saveSettings({ ...loadSettings(), size: 6, theme: 'night', keepAwake: false });
  solve(id(3), 60_000, { at: new Date(2027, 0, 1).getTime(), hints: 2 });
  keepGame(game(id(4)), 10);
  keepGame(game(id(5, 7, 6)), 20);
  const before = everything();
  const file = JSON.parse(JSON.stringify(makeBackup()));
  assert.deepEqual([file.app, file.version, file.saves.length], ['calcudoku', 1, 2]);

  kept.clear();
  saveSettings({ ...loadSettings(), size: 4 });
  solve(id(9), 1000);
  keepGame(game(id(8)), 30);
  assert.deepEqual(restoreBackup(file), { history: 1, saves: 2, damaged: 0 });
  assert.deepEqual(everything(), before);
});

test('a photo of the player is not in a backup, and one that is there stays', () => {
  kept.set('kc:v1:background', 'data:image/jpeg;base64,AAAA');
  saveSettings({ ...loadSettings(), background: 'custom' });
  const file = JSON.stringify(makeBackup());
  assert.ok(file.includes('"background":"custom"') && !file.includes('base64'));
  restoreBackup(JSON.parse(file));
  assert.equal(kept.get('kc:v1:background'), 'data:image/jpeg;base64,AAAA');
});

test('what is damaged in a backup is left out and counted', () => {
  keepGame(game(id(4)), 10);
  solve(id(3), 60_000);
  const { saves, history, ...rest } = makeBackup();
  const file = { ...rest, history: { ...history, '4-1-9': { finished: true } }, saves: [{ ...saves[0], values: [] }, null, ...saves] };
  assert.deepEqual(restoreBackup(file), { history: 1, saves: 1, damaged: 2 });
});

test('the page that comes up if the game does not start makes a backup with less in it', () => {
  keepGame(game(id(4)), 10);
  const { history, saves } = makeBackup();
  kept.clear();
  saveSettings({ ...loadSettings(), size: 6 });
  assert.deepEqual(restoreBackup({ app: 'calcudoku', version: 1, history, saves }), { history: 0, saves: 1, damaged: 0 });
  assert.equal(loadSettings().size, 6);
});

test('a file that is no backup changes nothing', () => {
  solve(id(3), 60_000);
  keepGame(game(id(4)), 10);
  const before = new Map(kept);
  const file = makeBackup();
  for (const broken of [{}, { ...file, version: 2 }, { ...file, history: undefined }, { ...file, history: null }, { ...file, history: [] }, { ...file, history: 'x' }]) {
    assert.throws(() => restoreBackup(broken), /^Error: That backup is /);
    assert.deepEqual(kept, before);
  }
});
