import { defineConfig } from 'vite';
import { page } from './tools/kit/page.ts';
import { buildStamp } from './tools/kit/stamp.ts';

export default defineConfig({
  // Relative, so that the built site works from any folder. On dandoku.com that is /calcudoku/.
  base: './',
  define: buildStamp(),
  plugins: [page({ slug: 'calcudoku', prefix: 'kc', app: 'calcudoku' })],
  build: { target: 'es2022' },
});
