/**
 * Makes the first puzzles of every belt on every board, checks them, and says what each belt
 * is like and how long its puzzles take to make.
 *
 *   node tools/verify.ts [how many of each] [threads]
 *
 * One solution is counted by tests/count.ts, which shares no code with the
 * solver of the game.
 *
 * A puzzle that turns up twice, turned and mirrored ones included, is a fault on
 * the larger boards: there are so many of them that it can only come from the
 * random numbers. A belt on 4x4 has no more than some thousands of different
 * puzzles, so there a few come twice, and they are only counted.
 */
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { makesTarget } from '../src/core/cages.ts';
import { STEPS, puzzleFor } from '../src/core/generator.ts';
import { linesOf } from '../src/core/lines.ts';
import { rate } from '../src/core/solver.ts';
import { LEVELS, SIGNS, SIZES, formatPuzzleId } from '../src/core/types.ts';
import type { Puzzle, PuzzleId } from '../src/core/types.ts';
import { countSolutions } from '../tests/count.ts';

interface Report {
  id: PuzzleId;
  faults: string[];
  steps: number;
  cages: number;
  shape: string;
  ms: number;
}

/** The puzzle as text, the same for all eight ways of turning and mirroring it. */
function shapeOf({ size, cages }: Puzzle): string {
  const turns: ((r: number, c: number) => [number, number])[] = [
    (r, c) => [r, c],
    (r, c) => [c, size - 1 - r],
    (r, c) => [size - 1 - r, size - 1 - c],
    (r, c) => [size - 1 - c, r],
    (r, c) => [r, size - 1 - c],
    (r, c) => [size - 1 - r, c],
    (r, c) => [c, r],
    (r, c) => [size - 1 - c, size - 1 - r],
  ];
  return turns
    .map((turn) =>
      cages
        .map(({ cells, sign, target }) => {
          const turned = cells.map((cell) => {
            const [r, c] = turn(Math.floor(cell / size), cell % size);
            return r * size + c;
          });
          return `${turned.sort((a, b) => a - b).join('.')}${sign}${target}`;
        })
        .sort()
        .join(' '),
    )
    .sort()[0];
}

function check(id: PuzzleId): Report {
  const start = performance.now();
  const puzzle = puzzleFor(id);
  const ms = performance.now() - start;
  const { size, level, cages, solution } = puzzle;
  const faults: string[] = [];
  const cells = cages.flatMap((cage) => cage.cells).sort((a, b) => a - b);
  if (cells.length !== size * size || cells.some((cell, i) => cell !== i)) faults.push('the cages do not cover the board once');
  for (const cage of cages) {
    if (cage.cells.length < 2 || cage.cells.length > 4) faults.push(`a cage of ${cage.cells.length}`);
    if (cage.cells.length > 2 && (cage.sign === '−' || cage.sign === '÷')) faults.push(`${cage.sign} in a cage of ${cage.cells.length}`);
    if (cage.cells.some((cell, i) => i > 0 && cell <= cage.cells[i - 1])) faults.push('cells out of order');
  }
  if (!SIGNS.every((sign) => cages.some((cage) => cage.sign === sign))) faults.push('a sign is missing');
  const found = countSolutions(size, cages);
  if (found !== 1) faults.push(`${found === 0 ? 'no solution' : 'more than one solution'}`);
  const rating = rate(size, cages);
  const [fewest, most] = STEPS[size][level];
  if (!rating.solved) faults.push('needs a guess');
  if (rating.level !== level) faults.push(`belt ${rating.level} instead of ${level}`);
  if (rating.steps < fewest || rating.steps > most) faults.push(`${rating.steps} deductions`);
  const full = 2 ** (size + 1) - 2;
  const wholeLine = (line: number[]): boolean => line.reduce((mask, cell) => mask | (1 << solution[cell]), 0) === full;
  if (!linesOf(size).lines.every(wholeLine)) faults.push('a digit missing in a line of the solution');
  if (!cages.every((cage) => makesTarget(cage, cage.cells.map((cell) => solution[cell])))) faults.push('the solution misses a target');
  return { id, faults, steps: rating.steps, cages: cages.length, shape: shapeOf(puzzle), ms };
}

if (!isMainThread) {
  parentPort!.on('message', (id: PuzzleId) => parentPort!.postMessage(check(id)));
} else {
  const each = Number(process.argv[2] ?? 100);
  const threads = Number(process.argv[3] ?? Math.max(1, availableParallelism() - 2));
  const jobs = SIZES.flatMap((size) => LEVELS.flatMap((level) => Array.from({ length: each }, (_, i): PuzzleId => ({ size, level, number: i + 1 }))));
  const reports: Report[] = [];
  let next = 0;
  await Promise.all(
    Array.from({ length: Math.min(threads, jobs.length) }, () =>
      new Promise<void>((resolve, reject) => {
        const worker = new Worker(new URL(import.meta.url));
        const give = (): void => {
          if (next < jobs.length) worker.postMessage(jobs[next++]);
          else void worker.terminate().then(() => resolve());
        };
        worker.on('message', (report: Report) => {
          reports.push(report);
          give();
        });
        worker.on('error', reject);
        give();
      }),
    ),
  );
  const at = (list: number[], part: number): number => [...list].sort((a, b) => a - b)[Math.floor(part * (list.length - 1))];
  for (const size of SIZES) {
    const own = LEVELS.map((level) => reports.filter((r) => r.id.size === size && r.id.level === level));
    const cell = (list: Report[]): string => `${at(list.map((r) => r.steps), 0)}-${at(list.map((r) => r.steps), 0.5)}-${at(list.map((r) => r.steps), 1)}`;
    console.log(`${size}x${size}  deductions, fewest-usual-most: ${own.map((list, i) => `${i + 1}: ${cell(list)}`).join('  ')}`);
    console.log(`     cages: ${own.map((list, i) => `${i + 1}: ${at(list.map((r) => r.cages), 0.5)}`).join('  ')}`);
    const time = (list: Report[]): string => [0.5, 0.95, 1].map((part) => at(list.map((r) => r.ms), part).toFixed(0)).join('-');
    console.log(`     ms to make one, usual-slow-slowest: ${own.map((list, i) => `${i + 1}: ${time(list)}`).join('  ')}`);
  }
  const twice = new Map<string, string>();
  let faults = 0;
  let repeats = 0;
  for (const { id, faults: own, shape } of reports) {
    const name = formatPuzzleId(id);
    if (twice.has(shape) && id.size === 4) repeats++;
    else if (twice.has(shape)) own.push(`the same as ${twice.get(shape)}`);
    twice.set(shape, name);
    if (own.length) {
      faults++;
      console.log(`${name}: ${own.join(', ')}`);
    }
  }
  console.log(`${reports.length} puzzles, ${faults} with a fault, ${repeats} on 4x4 that came before`);
  if (faults) process.exitCode = 1;
}
