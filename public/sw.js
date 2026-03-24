const CACHE_NAME = 'ticket-book-shell-v2';
const ASSETS_TO_CACHE = [
  '/',
  '/offline',
  '/manifest.webmanifest',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap',
  'https://placehold.co/180x180/065F46/FFFFFF?text=TB'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME && cacheName !== 'shared-files-cache') {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Handle PWA Share Target POST request
  if (request.method === 'POST' && url.pathname === '/add-certificate') {
    event.respondWith(
      (async () => {
        try {
          const formData = await event.request.formData();
          const file = formData.get('file');
          if (file) {
            const cache = await caches.open('shared-files-cache');
            await cache.put('/shared-image', new Response(file));
          }
          return Response.redirect('/?shared=true', 303);
        } catch (err) {
          return Response.redirect('/', 303);
        }
      })()
    );
    return;
  }

  // App Shell Strategy: Cache First for navigation and assets
  event.respondWith(
    caches.match(request).then((response) => {
      if (response) {
        return response;
      }

      // Intercept navigation requests (e.g., /certificate/[id]) to return the cached root (App Shell)
      if (request.mode === 'navigate') {
        return caches.match('/').then((shell) => {
          return shell || fetch(request).catch(() => caches.match('/offline'));
        });
      }

      return fetch(request).catch(() => {
        if (request.destination === 'image') {
          return caches.match('https://placehold.co/180x180/065F46/FFFFFF?text=TB');
        }
      });
    })
  );
});
