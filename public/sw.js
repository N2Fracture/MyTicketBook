const CACHE_NAME = 'ticket-book-cache-v1.1.0';
const OFFLINE_URL = '/offline';

const ASSETS_TO_CACHE = [
  '/',
  '/offline',
  '/manifest.webmanifest',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap'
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
          if (cacheName !== CACHE_NAME) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  // Handle POST requests from share target
  if (event.request.method === 'POST' && event.request.url.includes('/add-certificate')) {
    event.respondWith(
      (async () => {
        const formData = await event.request.formData();
        const file = formData.get('file');
        if (file) {
          const cache = await caches.open('shared-files-cache');
          await cache.put('/shared-image', new Response(file));
        }
        return Response.redirect('/?shared=true', 303);
      })()
    );
    return;
  }

  // Navigation requests: Network-first with Cache-fallback
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(async () => {
        const cache = await caches.open(CACHE_NAME);
        const cachedResponse = await cache.match(event.request.url);
        if (cachedResponse) return cachedResponse;
        
        // Final fallback
        return cache.match(OFFLINE_URL);
      })
    );
    return;
  }

  // Static assets: Cache-first
  event.respondWith(
    caches.match(event.request).then((response) => {
      return response || fetch(event.request);
    })
  );
});

// Listen for periodic sync to check expirations
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'check-expirations') {
    console.log('Periodic sync: Checking expirations...');
    // In a real PWA, we'd trigger a background notification here
  }
});
