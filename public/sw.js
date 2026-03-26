/**
 * @fileOverview Service Worker for My Ticket Book.
 * Implements a Cache-First strategy with an App Shell fallback for 100% offline usability.
 */

const CACHE_NAME = 'ticket-book-v1.1.0';
const APP_SHELL = [
  '/',
  '/manifest.webmanifest',
  '/offline',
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
  const url = new URL(request.url);

  // 1. Navigation Fallback: Return the cached App Shell for any internal page request
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => {
        return caches.match('/') || caches.match('/offline');
      })
    );
    return;
  }

  // 2. Cache-First for internal static assets and fonts
  if (
    url.origin === self.location.origin || 
    url.hostname === 'fonts.googleapis.com' || 
    url.hostname === 'fonts.gstatic.com'
  ) {
    event.respondWith(
      caches.match(request).then((response) => {
        return response || fetch(request).then((fetchResponse) => {
          return caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, fetchResponse.clone());
            return fetchResponse;
          });
        });
      })
    );
    return;
  }

  // 3. Network-Only for everything else (like AI API calls)
  event.respondWith(fetch(request));
});
