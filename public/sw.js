
const CACHE_NAME = 'cert-locker-v3';
const ASSETS_TO_CACHE = [
  '/',
  '/offline',
  '/vault-v3.webmanifest',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap'
];

// Install Event - Pre-cache the App Shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
  self.skipWaiting();
});

// Activate Event - Clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.filter((name) => name !== CACHE_NAME && !name.startsWith('shared-')).map((name) => caches.delete(name))
      );
    })
  );
  self.clients.claim();
});

// Fetch Event - Handle Offline Caching and Share Target
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // 1. Handle Web Share Target (POST to /add-certificate)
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
          return Response.redirect('/?shared=true', 303);
        } catch (err) {
          return Response.redirect('/?error=share-failed', 303);
        }
      })()
    );
    return;
  }

  // 2. Cache-First for Images (Unsplash, Picsum, and Blob URLs)
  if (event.request.destination === 'image' || url.hostname.includes('unsplash.com') || url.hostname.includes('picsum.photos')) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) return cachedResponse;
        return fetch(event.request).then((networkResponse) => {
          if (networkResponse.status === 200) {
            const cacheCopy = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(event.request, cacheCopy));
          }
          return networkResponse;
        });
      })
    );
    return;
  }

  // 3. Stale-While-Revalidate for App Shell and Navigation
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      const fetchPromise = fetch(event.request).then((networkResponse) => {
        if (networkResponse.status === 200) {
          const cacheCopy = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, cacheCopy));
        }
        return networkResponse;
      }).catch(() => {
        // Fallback to offline page for navigation requests
        if (event.request.mode === 'navigate') {
          return caches.match('/offline');
        }
      });
      return cachedResponse || fetchPromise;
    })
  );
});

// Background Sync for Expiration Checks
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'check-expirations') {
    // In a real app, logic to check IDB and show notifications would go here
    console.log('Periodic sync triggered: checking for expiring certificates');
  }
});
