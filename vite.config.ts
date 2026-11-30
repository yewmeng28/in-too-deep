import { defineConfig } from 'vitest/config';

export default defineConfig(async () => {
  const plugins = [];
  // iOS only exposes DeviceOrientation/DeviceMotion over HTTPS: `npm run dev:https` serves a
  // self-signed certificate so a phone on the same Wi-Fi can use motion controls.
  if (process.env.HTTPS) {
    const { default: basicSsl } = await import('@vitejs/plugin-basic-ssl');
    plugins.push(basicSsl());
  }
  return {
    plugins,
    // the large third-party art archives live under /public – the game only uses src/assets
    publicDir: false,
    build: { chunkSizeWarningLimit: 1800 },
    server: { host: true },
    test: { environment: 'node', include: ['tests/**/*.test.ts'] },
  };
});
