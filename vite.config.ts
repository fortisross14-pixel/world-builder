import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { viteSingleFile } from 'vite-plugin-singlefile';

// One self-contained page: works on GitHub Pages, as a shared page, or opened from disk.
export default defineConfig({
  base: './',
  assetsInclude: ['**/*.bin'],
  plugins: [svelte(), viteSingleFile()],
  build: { chunkSizeWarningLimit: 3000 },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 60000 },
});
