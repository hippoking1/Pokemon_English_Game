/* PokeEnglish Service Worker — Network-First App Shell + Versioned Asset Cache */
const BUILD_ID = '__POKEENGLISH_BUILD_ID__';
const SHELL_CACHE_PREFIX = 'pokeenglish-shell-';
const SHELL_CACHE = `${SHELL_CACHE_PREFIX}${BUILD_ID}`;
const SPRITE_CACHE = 'pokeenglish-sprites-v1';

const PRECACHE_PATHS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon.svg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(SHELL_CACHE).then(async (cache) => {
      await Promise.all(
        PRECACHE_PATHS.map(async (path) => {
          try {
            const req = new Request(path, { cache: 'reload' });
            const res = await fetch(req);
            if (res.ok) {
              await cache.put(path, res);
            }
          } catch {
            // Allow install to succeed even if an optional icon fails transiently
          }
        }),
      );
    }),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((key) => key.startsWith(SHELL_CACHE_PREFIX) && key !== SHELL_CACHE)
          .map((key) => caches.delete(key)),
      );
      await self.clients.claim();
    })(),
  );
});

self.addEventListener('message', (event) => {
  const data = event.data;
  if (!data || typeof data !== 'object') return;

  if (data.type === 'SKIP_WAITING') {
    void self.skipWaiting();
    return;
  }

  if (data.type === 'CLEAR_CACHES') {
    event.waitUntil(
      (async () => {
        const keys = await caches.keys();
        await Promise.all(
          keys
            .filter((key) => key.startsWith(SHELL_CACHE_PREFIX))
            .map((key) => caches.delete(key)),
        );
        if (event.ports && event.ports[0]) {
          event.ports[0].postMessage({ ok: true });
        }
      })(),
    );
  }
});

async function networkFirst(request, fallbackPath) {
  const cache = await caches.open(SHELL_CACHE);
  try {
    const fresh = await fetch(request, { cache: 'no-cache' });
    if (fresh.ok) {
      await cache.put(request, fresh.clone());
      if (fallbackPath) {
        await cache.put(fallbackPath, fresh.clone());
      }
    }
    return fresh;
  } catch {
    const cached = (await cache.match(request)) || (fallbackPath ? await cache.match(fallbackPath) : undefined);
    if (cached) return cached;
    return new Response('目前處於離線狀態，請重新連線後再試。', {
      status: 503,
      headers: { 'Content-Type': 'text/plain; charset=utf-8' },
    });
  }
}

async function cacheFirst(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  if (cached) return cached;
  const fresh = await fetch(request);
  if (fresh.ok) {
    await cache.put(request, fresh.clone());
  }
  return fresh;
}

async function staleWhileRevalidate(request, cacheName) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request);
  const networkPromise = fetch(request)
    .then((fresh) => {
      if (fresh.ok) {
        void cache.put(request, fresh.clone());
      }
      return fresh;
    })
    .catch(() => undefined);

  if (cached) {
    return cached;
  }
  const fresh = await networkPromise;
  if (fresh) return fresh;
  return new Response('', { status: 504 });
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // Never intercept version check endpoint — always hit fresh network
  if (url.origin === self.location.origin && url.pathname.endsWith('/version.json')) {
    event.respondWith(fetch(request, { cache: 'no-store' }));
    return;
  }

  // Optional sprite cache for PokeAPI official artwork (offline Pokedex support)
  if (
    url.origin === 'https://raw.githubusercontent.com' &&
    url.pathname.includes('/PokeAPI/sprites/')
  ) {
    event.respondWith(staleWhileRevalidate(request, SPRITE_CACHE));
    return;
  }

  // Do not intercept other cross-origin requests (Firebase Auth, Firestore, TTS, Google Fonts)
  if (url.origin !== self.location.origin) {
    return;
  }

  // HTML navigations: Network-First so app always boots the latest build when online
  if (request.mode === 'navigate') {
    event.respondWith(networkFirst(request, './index.html'));
    return;
  }

  // Manifest: Network-First
  if (url.pathname.endsWith('/manifest.webmanifest')) {
    event.respondWith(networkFirst(request));
    return;
  }

  // Vite content-hashed build bundles: Cache-First (immutable by hash)
  if (url.pathname.includes('/assets/')) {
    event.respondWith(cacheFirst(request, SHELL_CACHE));
    return;
  }

  // Other same-origin static files (icons, etc.): Stale-While-Revalidate
  event.respondWith(staleWhileRevalidate(request, SHELL_CACHE));
});
