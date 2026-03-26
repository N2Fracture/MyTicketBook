const CACHE_NAME = 'ticket-book-v2';
const APP_SHELL = [
  '/',
  '/offline',
  '/manifest.webmanifest',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(APP_SHELL);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const { request } = event;

  // Handle Navigation requests for App Shell fallback
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => {
        return caches.match('/') || caches.match('/offline');
      })
    );
    return;
  }

  // Cache-First strategy for static assets and font files
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) return cachedResponse;

      return fetch(request).then((response) => {
        // Only cache valid GET responses
        if (!response || response.status !== 200 || response.type !== 'basic' || request.method !== 'GET') {
          return response;
        }

        const responseToCache = response.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(request, responseToCache);
        });

        return response;
      }).catch(() => {
        // Fallback for images if needed
        if (request.destination === 'image') {
          return caches.match('https://placehold.co/600x400?text=Offline');
        }
      });
    })
  );
});

// Periodic background sync for notifications (mockup)
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'check-expirations') {
    event.waitUntil(checkExpirationsAndNotify());
  }
});

async function checkExpirationsAndNotify() {
  // This would typically involve checking IndexedDB and showing a notification
  console.log('Periodic sync check for certificate expirations...');
}