/**
 * My Ticket Book - Service Worker
 * Implements a Cache-First strategy for the App Shell and assets.
 * Provides a navigation fallback to support offline SPA routing.
 */

const CACHE_NAME = 'ticket-book-v1.1.0';
const APP_SHELL = [
  '/',
  '/offline',
  '/manifest.webmanifest',
  '/favicon.ico'
];

// Install Event: Pre-cache the App Shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('Pre-caching App Shell');
      return cache.addAll(APP_SHELL);
    })
  );
  self.skipWaiting();
});

// Activate Event: Clean up old caches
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

// Fetch Event: Cache-First Strategy
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // 1. App Shell Navigation Fallback
  // If the user navigates to any internal route (like /certificate/id), 
  // serve the root '/' from cache if offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => {
        return caches.match('/') || caches.match('/offline');
      })
    );
    return;
  }

  // 2. Cache-First for static assets (scripts, styles, images)
  event.respondWith(
    caches.match(request).then((response) => {
      if (response) return response;

      return fetch(request).then((fetchResponse) => {
        // Only cache valid responses from our origin or trusted CDNs
        if (
          fetchResponse.ok && 
          (url.origin === self.origin || 
           url.hostname.includes('fonts.googleapis.com') || 
           url.hostname.includes('fonts.gstatic.com'))
        ) {
          const responseClone = fetchResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(request, responseClone);
          });
        }
        return fetchResponse;
      });
    }).catch(() => {
      // Return a placeholder for failed image requests if offline
      if (request.destination === 'image') {
        return caches.match('/favicon.ico');
      }
    })
  );
});