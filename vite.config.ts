import { defineConfig } from 'vitest/config';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import { viteSingleFile } from 'vite-plugin-singlefile';
import { execSync } from 'node:child_process';

// The version is the moment of the last change, so the site and any copy of the same change agree.
let at = Date.now(); try { at = Number(execSync('git log -1 --format=%ct').toString().trim()) * 1000 || at; } catch { /* not a checkout */ }
const BUILD = { id: 'v', at };

// One self-contained page: works on GitHub Pages, as a shared page, or opened from disk.
export default defineConfig({
  base: './',
  assetsInclude: ['**/*.bin'],
  define: { __BUILD__: JSON.stringify(BUILD) },
  plugins: [svelte(), viteSingleFile(), { name: 'version-file', apply: 'build', generateBundle() { this.emitFile({ type: 'asset', fileName: 'version.json', source: JSON.stringify(BUILD) }); } }],
  build: { chunkSizeWarningLimit: 3000 },
  test: { include: ['tests/**/*.test.ts'], testTimeout: 60000 },
});
