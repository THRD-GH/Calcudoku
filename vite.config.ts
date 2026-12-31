import { defineConfig } from 'vite';

// The base is relative, so that the built site works from any folder.
export default defineConfig({
  base: './',
  define: { __BUILD_COMMIT__: '""', __BUILD_TIME__: '""' },
  build: { target: 'es2022' },
});
