/// <reference types="vitest/config" />
import { defineConfig } from 'vite';
import type { Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import { viteSingleFile } from 'vite-plugin-singlefile';

/**
 * Puts the favicon into the built page as a data URL, so dist/index.html stays one self-contained file.
 * vite-plugin-singlefile inlines the scripts and styles, but a linked icon would otherwise be a separate file.
 */
function inlineFavicon(): Plugin {
  return {
    name: 'inline-favicon',
    apply: 'build',
    enforce: 'post',
    generateBundle(_options, bundle) {
      const html = bundle['index.html'];
      if (!html || html.type !== 'asset' || typeof html.source !== 'string') return;
      html.source = html.source.replace(/(<link rel="icon" type="image\/png" href=")(?:\.\/)?([^"]+\.png)(")/, (all, before: string, file: string, after: string) => {
        const icon = bundle[file];
        if (!icon || icon.type !== 'asset' || typeof icon.source === 'string') return all;
        let bin = '';
        for (const b of icon.source) bin += String.fromCharCode(b);
        delete bundle[file];
        return `${before}data:image/png;base64,${btoa(bin)}${after}`;
      });
    },
  };
}

export default defineConfig({
  plugins: [react(), viteSingleFile(), inlineFavicon()],
  build: { target: 'es2020' },
  test: { environment: 'node', include: ['tests/**/*.test.ts'] },
});
