/**
 * The Cert Locker - Service Worker v3.0.0
 * Provides true offline functionality, image caching, and share target handling.
 */

const CACHE_NAME = 'cert-locker-cache-v3';
const OFFLINE_URL = '/offline';

// Assets to cache immediately on install
const INITIAL_ASSETS = [
  '/',
  OFFLINE_URL,
  '/vault-v3.webmanifest',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('SW: Pre-caching initial assets');
      return cache.addAll(INITIAL_ASSETS);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) => Promise.all(
      keys.map((key) => {
        if (key !== CACHE_NAME) {
          console.log('SW: Removing old cache', key);
          return caches.delete(key);
        }
      })
    ))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // 1. Handle Web Share Target (POST /add-certificate)
  // This allows the PWA to receive images shared from the OS while offline.
  if (event.request.method === 'POST' && url.pathname === '/add-certificate') {
    event.respondWith(
      (async () => {
        try {
          const formData = await event.request.formData();
          const file = formData.get('file');
          if (file) {
            const cache = await caches.open('shared-files-cache');
            await cache.put('/shared-image', new Response(file));
          }
        } catch (error) {
          console.error('SW: Share target error', error);
        }
        return Response.redirect('/?shared=true', 303);
      })()
    );
    return;
  }

  // 2. Navigation requests (HTML pages)
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(async () => {
        const cachedResponse = await caches.match(event.request);
        if (cachedResponse) return cachedResponse;
        
        // Fallback to home page or offline page
        const homeResponse = await caches.match('/');
        return homeResponse || caches.match(OFFLINE_URL);
      })
    );
    return;
  }

  // 3. Image Caching (Cache-First)
  // Ensures certificate images from external sources are persisted locally.
  if (
    event.request.destination === 'image' || 
    url.hostname.includes('unsplash.com') || 
    url.hostname.includes('picsum.photos')
  ) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        
        return fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const copy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
          }
          return networkResponse;
        }).catch(() => {
          // If offline and not in cache, return nothing
          return new Response('', { status: 404 });
        });
      })
    );
    return;
  }

  // 4. General Assets (Stale-While-Revalidate)
  event.respondWith(
    caches.match(event.request).then((cached) => {
      const networked = fetch(event.request).then((networkResponse) => {
        if (networkResponse && networkResponse.status === 200) {
          const copy = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        }
        return networkResponse;
      }).catch(() => {
        // Silently fail network fetch if offline
      });
      return cached || networked;
    })
  );
});

// Background Sync Listener
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'check-expirations') {
    console.log('SW: Periodic sync for expirations triggered.');
    // Notification logic would go here if we were using a Push service, 
    // but for true offline we rely on the app's local logic when opened.
  }
});
