/**
 * My Ticket Book - Service Worker
 * Handles offline caching and PWA functionality.
 */

const CACHE_NAME = 'ticket-book-shell-v2';
const OFFLINE_URL = '/offline';

const STATIC_ASSETS = [
  '/',
  OFFLINE_URL,
  '/manifest.webmanifest',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap',
  'https://placehold.co/192x192/065F46/FFFFFF?text=TB',
  'https://placehold.co/512x512/065F46/FFFFFF?text=TB'
];

// Install: Cache the app shell and offline page
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('[SW] Caching app shell');
      return cache.addAll(STATIC_ASSETS);
    })
  );
  self.skipWaiting();
});

// Activate: Clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheName !== CACHE_NAME) {
            console.log('[SW] Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});

// Fetch: Serve from cache if offline
self.addEventListener('fetch', (event) => {
  // We only want to intercept GET requests
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // Handle navigation requests
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          // If we're online, cache the page for future offline use
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          return response;
        })
        .catch(() => {
          // If offline, try the cache
          return caches.match(event.request).then((response) => {
            return response || caches.match(OFFLINE_URL);
          });
        })
    );
    return;
  }

  // Handle static assets (fonts, images, scripts)
  event.respondWith(
    caches.match(event.request).then((response) => {
      return response || fetch(event.request).then((fetchResponse) => {
        // Cache successful asset fetches
        if (fetchResponse.status === 200 && url.origin === self.location.origin) {
          const copy = fetchResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return fetchResponse;
      });
    })
  );
});

// Handle PWA Share Target (Images/PDFs shared to the app)
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (url.pathname === '/add-certificate' && event.request.method === 'POST') {
    event.respondWith(
      (async () => {
        const formData = await event.request.formData();
        const file = formData.get('file');
        
        // Store the shared file in a temporary cache so the app can pick it up after redirect
        const cache = await caches.open('shared-files-cache');
        await cache.put('/shared-image', new Response(file));
        
        // Redirect to the home page with a flag
        return Response.redirect('/?shared=true', 303);
      })()
    );
  }
});
