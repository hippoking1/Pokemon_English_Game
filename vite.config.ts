import { defineConfig } from 'vite';

export default defineConfig({
  base: '/Pokemon_English_Game/',
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          'firebase-core': ['firebase/app', 'firebase/auth'],
          'firebase-db': ['firebase/firestore'],
          gsap: ['gsap'],
        },
      },
    },
  },
});
