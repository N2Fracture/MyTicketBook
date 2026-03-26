/**
 * Service Worker for My Ticket Book
 * Implements a Cache-First App Shell strategy for offline-first usage.
 */

const CACHE_NAME = 'ticket-book-shell-v1';
const OFFLINE_URL = '/offline';

const APP_SHELL = [
  '/',
  OFFLINE_URL,
  '/manifest.webmanifest',
  '/favicon.ico',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('Opened cache');
      return cache.addAll(APP_SHELL);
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
            console.log('Deleting old cache:', cacheName);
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

  // 1. Navigation Fallback: Handle /certificate/* and other routes by serving the root shell
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => {
        // Return the root shell for any navigation request while offline.
        // Next.js will then handle the route on the client side using local IndexedDB data.
        return caches.match('/') || caches.match(OFFLINE_URL);
      })
    );
    return;
  }

  // 2. Strategy: Cache-First for static assets (Next.js chunks, fonts, local images)
  if (
    url.origin === self.origin && 
    (url.pathname.startsWith('/_next/static/') || 
     url.pathname.startsWith('/static/') ||
     url.pathname.endsWith('.woff2') ||
     url.pathname.endsWith('.js') ||
     url.pathname.endsWith('.css'))
  ) {
    event.respondWith(
      caches.match(request).then((cachedResponse) => {
        if (cachedResponse) return cachedResponse;
        return fetch(request).then((networkResponse) => {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, responseToCache));
          return networkResponse;
        });
      })
    );
    return;
  }

  // 3. Strategy: Network-First fallback to cache for everything else
  event.respondWith(
    fetch(request).catch(() => caches.match(request))
  );
});
