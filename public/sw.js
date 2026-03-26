const CACHE_NAME = 'ticket-book-v2';
const APP_SHELL = [
  '/',
  '/offline',
  '/manifest.webmanifest',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap'
];

// Install Event - Pre-cache the App Shell
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      console.log('Pre-caching App Shell');
      return cache.addAll(APP_SHELL);
    })
  );
  self.skipWaiting();
});

// Activate Event - Cleanup old caches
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

// Fetch Event - Cache-First for Shell, Network-First for others
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Handle Share Target / POST requests
  if (event.request.method === 'POST' && url.pathname === '/add-certificate') {
    event.respondWith(
      (async () => {
        const formData = await event.request.formData();
        const file = formData.get('file');
        if (file) {
          const cache = await caches.open('shared-files-cache');
          await cache.put('/shared-image', new Response(file));
          return Response.redirect('/?shared=true', 303);
        }
        return Response.redirect('/', 303);
      })()
    );
    return;
  }

  // App Shell & Certificate Pages (App Shell Fallback)
  if (
    event.request.mode === 'navigate' || 
    url.pathname.startsWith('/certificate/') ||
    APP_SHELL.includes(url.pathname)
  ) {
    event.respondWith(
      caches.match('/').then((response) => {
        return response || fetch(event.request).catch(() => caches.match('/offline'));
      })
    );
    return;
  }

  // General Assets (Images, CSS, JS) - Cache-First
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      if (cachedResponse) return cachedResponse;

      return fetch(event.request).then((networkResponse) => {
        // Cache successful GET requests for internal assets
        if (
          networkResponse.status === 200 && 
          (url.origin === self.location.origin || url.hostname.includes('fonts'))
        ) {
          const responseToCache = networkResponse.clone();
          caches.open(CACHE_NAME).then((cache) => {
            cache.put(event.request, responseToCache);
          });
        }
        return networkResponse;
      }).catch(() => {
          if (event.request.destination === 'image') {
              // Return a placeholder if offline and image not in cache
              return caches.match('https://placehold.co/600x400/065F46/FFFFFF?text=Offline');
          }
      });
    })
  );
});