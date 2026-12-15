import { defineConfig } from 'vite';

// base: './' keeps the build portable (itch.io, Electron/Tauri wrappers for Steam, static hosting).
export default defineConfig({
  base: './',
  build: { target: 'es2022', assetsInlineLimit: 0 },
});
