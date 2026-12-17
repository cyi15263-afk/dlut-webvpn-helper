import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { build as esbuild } from 'esbuild';
import { defineConfig, type Plugin } from 'vite';
// @ts-expect-error -- untyped local build helper script
import { generateExtensionIcons } from './scripts/generate-icons.mjs';

const extDir = fileURLToPath(new URL('.', import.meta.url));
const repoRoot = fileURLToPath(new URL('..', import.meta.url));
const sharedDir = fileURLToPath(new URL('../shared', import.meta.url));
const distDir = path.resolve(extDir, 'dist');

function buildMv3ArtifactsPlugin(): Plugin {
  return {
    name: 'dlut-webvpn-mv3-artifacts',
    async closeBundle() {
      fs.mkdirSync(distDir, { recursive: true });

      // Bundle background Service Worker into a single self-contained file (no runtime imports).
      await esbuild({
        entryPoints: [path.resolve(extDir, 'src/background.ts')],
        outfile: path.resolve(distDir, 'background.js'),
        bundle: true,
        format: 'iife',
        platform: 'browser',
        target: ['chrome102', 'edge102'],
        minify: true,
        alias: {
          '@shared': sharedDir,
        },
      });

      // Copy and validate manifest.json.
      const manifestRaw = fs.readFileSync(path.resolve(extDir, 'manifest.json'), 'utf8');
      JSON.parse(manifestRaw);
      fs.writeFileSync(path.resolve(distDir, 'manifest.json'), manifestRaw);

      // Verify zh_CN locale file copied by Vite publicDir is valid JSON.
      const localeRaw = fs.readFileSync(
        path.resolve(distDir, '_locales/zh_CN/messages.json'),
        'utf8',
      );
      JSON.parse(localeRaw);

      // Generate real PNG icons (16x16, 48x48, 128x128).
      generateExtensionIcons(path.resolve(distDir, 'icons'));
    },
  };
}

export default defineConfig({
  root: extDir,
  base: './',
  plugins: [buildMv3ArtifactsPlugin()],
  resolve: {
    alias: {
      '@shared': sharedDir,
    },
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    target: ['chrome102', 'edge102'],
    rollupOptions: {
      input: {
        popup: path.resolve(extDir, 'popup.html'),
      },
    },
  },
  server: {
    fs: {
      allow: [repoRoot],
    },
  },
});
