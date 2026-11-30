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
    // the large third-party art archives live under /public – the game only uses src/assets
    publicDir: false,
    build: { chunkSizeWarningLimit: 1800 },
    server: { host: true },
    test: { environment: 'node', include: ['tests/**/*.test.ts'] },
  };
});
