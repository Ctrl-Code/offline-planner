import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { VitePWA } from 'vite-plugin-pwa';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const git = (...args: string[]) => {
  try {
    return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return ''; // no git or not a repo: build info just omits the commit
  }
};
const commit = git('rev-parse', '--short', 'HEAD');
const dirty = commit && git('status', '--porcelain') ? '+' : '';
const version = JSON.parse(readFileSync('package.json', 'utf8')).version;

const server = { host: '0.0.0.0', port: 3011, strictPort: true };

export default defineConfig({
  server,
  preview: server,
  define: {
    __APP_VERSION__: JSON.stringify(version),
    __APP_COMMIT__: JSON.stringify(commit && commit + dirty),
    __APP_BUILT__: JSON.stringify(new Date().toISOString()),
  },
  plugins: [
    react(),
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Planner',
        short_name: 'Planner',
        description: 'Offline daily and monthly planner',
        id: '/',
        display: 'standalone',
        start_url: '/',
        scope: '/',
        background_color: '#F7F9FE',
        theme_color: '#F7F9FE',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
        ],
      },
      workbox: { globPatterns: ['**/*.{js,css,html,svg,png,webmanifest,woff2}'] },
    }),
  ],
});
