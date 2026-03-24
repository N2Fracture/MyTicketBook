/**
 * My Ticket Book - Service Worker
 * Implements an Offline-First / Cache-First strategy for the App Shell.
 */

const CACHE_NAME = 'ticket-book-shell-v2';
const STATIC_ASSETS = [
  '/',
  '/offline',
  '/manifest.webmanifest',
  '/favicon.ico',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap',
];

// Install: Cache the application shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('Caching App Shell');
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

// Activate: Clean up old caches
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

// Fetch: Network-First for dynamic, Cache-First for static, Navigation Fallback for dynamic routes
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // 1. Navigation Fallback (App Shell)
  // This ensures /certificate/[id] works offline by serving the root index
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => {
        return caches.match('/');
      })
    );
    return;
  }

  // 2. Handle static assets (JS, CSS, Fonts, Images from Unsplash/Picsum)
  event.respondWith(
    caches.match(request).then((cachedResponse) => {
      if (cachedResponse) return cachedResponse;

      return fetch(request).then((networkResponse) => {
        // Cache successful basic requests
        if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, responseToCache);
          });
        }
        return networkResponse;
      }).catch(() => {
        // If everything fails and it's an image, we could provide a placeholder here if needed
        return null;
      });
    })
  );
});

// Background Sync / Periodic Sync could be handled here for expirations
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'check-expirations') {
    // In a real app, you'd trigger a local notification here
    console.log('Background check for expiring certificates...');
  }
});
