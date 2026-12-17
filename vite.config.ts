import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { defineConfig, type Plugin } from 'vite';

interface PackageMeta {
  version?: string;
}

const pkg = JSON.parse(
  readFileSync(resolve(__dirname, 'package.json'), 'utf8'),
) as PackageMeta;

const appVersion = pkg.version ?? '2.0.0';
const builtAt = new Date().toISOString();
const shortSha = (process.env.GITHUB_SHA ?? '').slice(0, 7);
const buildId = shortSha
  ? `${shortSha}-${Date.now().toString(36)}`
  : `v${appVersion}-${Date.now().toString(36)}`;

function pwaVersionPlugin(): Plugin {
  const versionPayload = JSON.stringify(
    {
      version: appVersion,
      buildId,
      builtAt,
    },
    null,
    2,
  );

  return {
    name: 'pokeenglish-pwa-version',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const reqPath = (req.url ?? '').split('?')[0] ?? '';
        if (reqPath.endsWith('/version.json')) {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end(versionPayload);
          return;
        }
        next();
      });
    },
    generateBundle() {
      this.emitFile({
        type: 'asset',
        fileName: 'version.json',
        source: versionPayload,
      });

      const swTemplate = readFileSync(
        resolve(__dirname, 'src/pwa/sw.template.js'),
        'utf8',
      );
      const swSource = swTemplate.replace(/__POKEENGLISH_BUILD_ID__/g, buildId);
      this.emitFile({
        type: 'asset',
        fileName: 'sw.js',
        source: swSource,
      });
    },
  };
}

export default defineConfig({
  base: '/Pokemon_English_Game/',
  define: {
    __APP_VERSION__: JSON.stringify(appVersion),
    __APP_BUILD_ID__: JSON.stringify(buildId),
    __APP_BUILT_AT__: JSON.stringify(builtAt),
  },
  plugins: [pwaVersionPlugin()],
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
