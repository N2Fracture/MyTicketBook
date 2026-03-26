/**
 * @fileOverview Service Worker for My Ticket Book.
 * Implements a Cache-First strategy for the App Shell and a Navigation Fallback.
 */

const CACHE_NAME = 'ticket-book-shell-v3';
const APP_SHELL = [
  '/',
  '/offline',
  '/manifest.webmanifest',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap',
];

// 1. Installation: Cache the core App Shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[SW] Caching App Shell');
      return cache.addAll(APP_SHELL);
    })
  );
  self.skipWaiting();
});

// 2. Activation: Clean up old caches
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

// 3. Fetching: Implement Cache-First with Network Fallback
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip cross-origin requests like Firebase AI or Auth which shouldn't be cached this way
  if (url.origin !== self.location.origin && !url.hostname.includes('fonts.')) {
    return;
  }

  // Navigation Fallback: Return the root shell for any navigation request (SPA mode)
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => {
        return caches.match('/').then((response) => {
            return response || caches.match('/offline');
        });
      })
    );
    return;
  }

  // Static Assets (Images, Fonts, Scripts): Cache-First
  event.respondWith(
    caches.match(request).then((response) => {
      if (response) return response;

      return fetch(request).then((networkResponse) => {
        // Only cache successful GET requests
        if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
          return networkResponse;
        }

        const responseToCache = networkResponse.clone();
        caches.open(CACHE_NAME).then((cache) => {
          cache.put(request, responseToCache);
        });

        return networkResponse;
      }).catch(() => {
          // If network fails and no cache, just let it fail or return specific fallback
          if (request.destination === 'image') {
              return caches.match('/placeholder.png'); // Example
          }
      });
    })
  );
});
