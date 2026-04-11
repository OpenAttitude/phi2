import vue from '@vitejs/plugin-vue';
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';

const rootDir = fileURLToPath(new URL('.', import.meta.url));

export default defineConfig({
  root: rootDir,
  base: process.env.BASE_URL ?? '/',
  publicDir: 'public',
  plugins: [vue()],
  optimizeDeps: {
    entries: [fileURLToPath(new URL('./index.html', import.meta.url))],
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
});
