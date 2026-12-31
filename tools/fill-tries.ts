/**
 * Finds the boards of the game and writes src/core/tries.ts: for each size, each
 * belt and each number, which try of the generator is the first that fits.
 *
 *   node tools/fill-tries.ts [how many numbers] [threads]
 *
 * It takes a few minutes, nearly all of them for the rare belts. The result does
 * not depend on the number of threads. Once the game is out, a change to what
 * comes out of here changes puzzles that people have saved.
 */
import { writeFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { Worker, isMainThread, parentPort } from 'node:worker_threads';
import { searchFor } from '../src/core/generator.ts';
import { LEVELS, SIZES } from '../src/core/types.ts';
import type { PuzzleId } from '../src/core/types.ts';

if (!isMainThread) {
  parentPort!.on('message', (id: PuzzleId) => parentPort!.postMessage(searchFor(id)));
} else {
  const count = Number(process.argv[2] ?? 500);
  // Two are left for whoever is working on this machine.
  const threads = Number(process.argv[3] ?? Math.max(1, availableParallelism() - 2));
  const found = new Map<string, number[]>();
  // The rare belts first, so that no thread is left alone with them at the end.
  const jobs = [...LEVELS].reverse().flatMap((level) =>
    SIZES.flatMap((size) => {
      found.set(`${size}-${level}`, []);
      return Array.from({ length: count }, (_, i): PuzzleId => ({ size, level, number: i + 1 }));
    }),
  );
  const start = performance.now();
  let next = 0;
  let done = 0;
  await Promise.all(
    Array.from({ length: threads }, () =>
      new Promise<void>((resolve, reject) => {
        const worker = new Worker(new URL(import.meta.url));
        let job: PuzzleId | undefined;
        const give = (): void => {
          job = jobs[next++];
          if (job) worker.postMessage(job);
          else void worker.terminate().then(() => resolve());
        };
        worker.on('message', (attempt: number) => {
          found.get(`${job!.size}-${job!.level}`)![job!.number - 1] = attempt;
          if (++done % 1000 === 0) console.log(`${done} of ${jobs.length}, ${Math.round((performance.now() - start) / 1000)} s`);
          give();
        });
        worker.on('error', reject);
        give();
      }),
    ),
  );
  const table = SIZES.map((size) => {
    const belts = LEVELS.map((level) => `    ${level}: '${found.get(`${size}-${level}`)!.map((n) => n.toString(36)).join(',')}',`);
    return `  ${size}: {\n${belts.join('\n')}\n  },`;
  });
  const text = `import type { Level, Size } from './types.ts';

/** How many puzzles each belt has on each board. */
export const POOL_SIZE = ${count};

/**
 * Which try of the generator each puzzle is, in base 36: the first entry is
 * number 1. Written by tools/fill-tries.ts, never by hand.
 */
export const TRIES: Record<Size, Record<Level, string>> = {
${table.join('\n')}
};
`;
  writeFileSync(new URL('../src/core/tries.ts', import.meta.url), text);
  console.log(`${jobs.length} puzzles, ${Math.round(text.length / 1024)} kB, ${Math.round((performance.now() - start) / 1000)} s`);
}
