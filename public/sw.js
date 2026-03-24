const CACHE_NAME = 'ticket-book-v2';
const APP_SHELL = [
  '/',
  '/offline',
  '/manifest.webmanifest',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('Pre-caching App Shell');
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
  const url = new URL(event.request.url);

  // Handle PWA Share Target (POST request to /add-certificate)
  if (event.request.method === 'POST' && url.pathname === '/add-certificate') {
    event.respondWith(
      (async () => {
        const formData = await event.request.formData();
        const file = formData.get('file');
        if (file) {
          const cache = await caches.open('shared-files-cache');
          await cache.put('/shared-image', new Response(file));
        }
        return Response.redirect('/?shared=true', 303);
      })()
    );
    return;
  }

  // App Shell Strategy: 
  // Intercept navigation requests to show the shell even if the specific page isn't cached
  if (event.request.mode === 'navigate') {
    event.respondWith(
      fetch(event.request).catch(() => {
        // Fallback to the root '/' which is the cached App Shell
        return caches.match('/');
      })
    );
    return;
  }

  // Cache-First strategy for static assets and shell components
  event.respondWith(
    caches.match(event.request).then((response) => {
      return response || fetch(event.request).then((fetchResponse) => {
        // Optionally cache new successful GET requests
        if (event.request.method === 'GET' && fetchResponse.status === 200) {
           const responseClone = fetchResponse.clone();
           caches.open(CACHE_NAME).then(cache => cache.put(event.request, responseClone));
        }
        return fetchResponse;
      });
    }).catch(() => {
      if (event.request.destination === 'image') {
        return caches.match('https://placehold.co/600x400/065F46/FFFFFF?text=Offline');
      }
    })
  );
});

// Periodic Sync for expiration notifications
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'check-expirations') {
    // In a real implementation, this would trigger a background fetch 
    // and local notification. For now, we log the event.
    console.log('Background Expiry Check Triggered');
  }
});
