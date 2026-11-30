import { defineConfig } from 'vitest/config';

// GitHub Pages serves a project site from a sub-path (https://<user>.github.io/<repo>/), so CI passes BASE_PATH.
// Locally (dev, preview, smoke test) it is unset and everything is served from '/'.
const base = ('/' + (process.env.BASE_PATH ?? '').replace(/^\/+|\/+$/g, '') + '/').replace(/\/{2,}/g, '/');

export default defineConfig(async () => {
  const plugins = [];
  // iOS only exposes DeviceOrientation/DeviceMotion over HTTPS: `npm run dev:https` serves a
  // self-signed certificate so a phone on the same Wi-Fi can use motion controls.
  if (process.env.HTTPS) {
    const { default: basicSsl } = await import('@vitejs/plugin-basic-ssl');
    plugins.push(basicSsl());
  }
  return {
    base,
    plugins,
    // `static/` holds only the web-app manifest and icons. (The large third-party art archives live under /public and are not used by the game.)
    publicDir: 'static',
    build: {
      // Phaser is ~1.2 MB on its own: its own chunk means a game-code update does not force players to re-download it
      rollupOptions: { output: { manualChunks: { phaser: ['phaser'] } } },
      chunkSizeWarningLimit: 1500,
    // never inline images as base64: the 142 fish animation strips (and other small PNGs) would bloat the JS bundle, and they only need to load when shown
    assetsInlineLimit: 0,
    },
    server: { host: true },
    test: { environment: 'node', include: ['tests/**/*.test.ts'] },
  };
});
