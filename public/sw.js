const CACHE_NAME = 'cert-locker-v3-cache';
const OFFLINE_URL = '/offline';

const ASSETS_TO_CACHE = [
  '/',
  OFFLINE_URL,
  '/vault-v3.webmanifest',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('Opened cache');
      return cache.addAll(ASSETS_TO_CACHE);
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
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  // Handle Web Share Target POST requests
  if (event.request.method === 'POST' && event.request.url.includes('/add-certificate')) {
    event.respondWith(
      (async () => {
        try {
          const formData = await event.request.formData();
          const file = formData.get('file');
          
          if (file) {
            const cache = await caches.open('shared-files-cache');
            // Store the file as a response to a specific URL that the app can check
            await cache.put('/shared-image', new Response(file));
          }
          
          // Redirect to the home page with a flag to trigger the shared file logic
          return Response.redirect('/?shared=true', 303);
        } catch (err) {
          console.error('Service Worker Share Target error:', err);
          return Response.redirect('/?error=share-failed', 303);
        }
      })()
    );
    return;
  }

  // Handle standard GET requests
  event.respondWith(
    caches.match(event.request).then((response) => {
      // Return cached response if found
      if (response) {
        return response;
      }

      // Otherwise try the network
      return fetch(event.request).then((networkResponse) => {
        // If it's an image, cache it for future offline use (Cache-First strategy)
        if (event.request.destination === 'image' && networkResponse.status === 200) {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return networkResponse;
      }).catch(() => {
        // If network fails and it's a navigation request, show the offline page
        if (event.request.mode === 'navigate') {
          return caches.match(OFFLINE_URL);
        }
        return null;
      });
    })
  );
});

// Periodic sync for expirations (if supported)
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'check-expirations') {
    // In a real app, you would fetch from IDB here and show notifications
    // But since SW doesn't have direct DOM access, we usually just ping the client
    console.log('Periodic sync triggered');
  }
});
