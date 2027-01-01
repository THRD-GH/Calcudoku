/** Writes dist/sw.js after a build: the worker that keeps the game on the device, so that it plays offline. */
import { writeServiceWorker } from './kit/service-worker.ts';

writeServiceWorker({ prefix: 'kc' });
