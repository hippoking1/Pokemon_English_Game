import { defineConfig } from 'vite';

export default defineConfig({
  base: '/Pokemon_English_Game/',
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('firebase/app') || id.includes('firebase/auth')) {
            return 'firebase-core';
          }
          if (id.includes('firebase/firestore')) {
            return 'firebase-db';
          }
          if (id.includes('node_modules/gsap')) {
            return 'gsap';
          }
          if (id.includes('src/data/packs/moe-1200/')) {
            return 'moe-1200-vocab';
          }
          if (id.includes('src/data/packs/advanced/')) {
            return 'adv-lv7-10-vocab';
          }
          if (id.includes('src/data/packs/ja/')) {
            return 'vocab-ja';
          }
          if (id.includes('src/data/packs/it/')) {
            return 'vocab-it';
          }
          if (id.includes('src/data/packs/de/')) {
            return 'vocab-de';
          }
          if (id.includes('src/data/beginner/')) {
            return 'beginner-curricula';
          }
          return undefined;
        },
      },
    },
  },
});
