const CACHE_NAME = 'cert-locker-v4';
const ASSETS_TO_CACHE = [
  '/',
  '/offline',
  '/vault-v3.webmanifest',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap',
];

// Install event: cache the app shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
  self.skipWaiting();
});

// Activate event: clean up old caches
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name))
      );
    })
  );
  self.clients.claim();
});

// Fetch event: network first with fallback to cache for pages, cache-first for images
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Strategy: Cache-First for images (Unsplash, Picsum, etc.)
  if (
    event.request.destination === 'image' || 
    url.hostname.includes('unsplash.com') || 
    url.hostname.includes('picsum.photos') ||
    url.hostname.includes('placehold.co')
  ) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) return cachedResponse;
        return fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseToCache);
            });
          }
          return networkResponse;
        }).catch(() => {
           // Fallback for missing images
           return caches.match('https://placehold.co/600x400/172554/FBBF24?text=Offline+Image');
        });
      })
    );
    return;
  }

  // Strategy: Stale-While-Revalidate for navigation and assets
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      const fetchPromise = fetch(event.request).then((networkResponse) => {
        // Only cache successful basic requests
        if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return networkResponse;
      }).catch(() => {
          // If network fails and we are navigating, show the offline page
          if (event.request.mode === 'navigate') {
              return caches.match('/offline') || caches.match('/');
          }
      });

      return cachedResponse || fetchPromise;
    })
  );
});

// Handle background sync for expirations (optional)
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'check-expirations') {
    // This would ideally trigger a local notification check
    console.log('Checking for expiring certificates in background...');
  }
});
