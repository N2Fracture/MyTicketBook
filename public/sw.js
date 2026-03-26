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
        keys.map((key) => {
          if (key !== CACHE_NAME) {
            return caches.delete(key);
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

  // Handle Share Target
  if (request.method === 'POST' && url.pathname === '/add-certificate') {
    event.respondWith(
      (async () => {
        const formData = await event.request.formData();
        const file = formData.get('file');
        const cache = await caches.open('shared-files-cache');
        await cache.put('/shared-image', new Response(file));
        return Response.redirect('/?shared=true', 303);
      })()
    );
    return;
  }

  // App Shell Strategy: Cache First, fallback to Network
  // Special handling for dynamic routes like /certificate/[id]
  if (url.pathname.startsWith('/certificate/') || url.pathname === '/') {
    event.respondWith(
      caches.match('/').then((response) => {
        return response || fetch(request).catch(() => caches.match('/offline'));
      })
    );
    return;
  }

  // Default Strategy: Cache First for static assets
  event.respondWith(
    caches.match(request).then((response) => {
      return response || fetch(request).then((networkResponse) => {
        if (request.method === 'GET' && networkResponse.status === 200 && (url.origin === self.location.origin || url.hostname.includes('fonts.'))) {
          const responseClone = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, responseClone));
        }
        return networkResponse;
      }).catch(() => {
        if (request.mode === 'navigate') {
          return caches.match('/offline');
        }
      });
    })
  );
});

// Periodic sync for notifications
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'check-expirations') {
    // Logic for background notification checks can be implemented here
    console.log('Checking expirations in background...');
  }
});
