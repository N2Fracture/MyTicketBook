const CACHE_NAME = 'cert-locker-v3-cache';
const ASSETS_TO_CACHE = [
  '/',
  '/offline',
  '/vault-v3.webmanifest',
  'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&display=swap'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(ASSETS_TO_CACHE);
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.filter((name) => name !== CACHE_NAME).map((name) => caches.delete(name))
      );
    })
  );
});

self.addEventListener('fetch', (event) => {
  // Handle share target POST request
  if (event.request.method === 'POST' && event.request.url.includes('/add-certificate')) {
    event.respondWith(
      (async () => {
        try {
            const formData = await event.request.formData();
            const file = formData.get('file');
            if (file) {
              const cache = await caches.open('shared-files-cache');
              await cache.put('/shared-image', new Response(file));
              return Response.redirect('/?shared=true', 303);
            }
        } catch (e) {
            console.error('Shared file processing failed', e);
        }
        return Response.redirect('/', 303);
      })()
    );
    return;
  }

  // Use Stale-While-Revalidate for app assets, Network-First for others
  event.respondWith(
    caches.match(event.request).then((cachedResponse) => {
      const fetchPromise = fetch(event.request).then((networkResponse) => {
        // Cache external images (Picsum/Unsplash) as they are viewed
        if (event.request.url.includes('images.unsplash.com') || event.request.url.includes('picsum.photos')) {
            const cacheCopy = networkResponse.clone();
            caches.open('image-vault').then(cache => cache.put(event.request, cacheCopy));
        }
        return networkResponse;
      }).catch(() => {
        if (event.request.mode === 'navigate') {
          return caches.match('/offline') || caches.match('/');
        }
        // Check for cached images if network fails
        if (event.request.url.includes('images.unsplash.com') || event.request.url.includes('picsum.photos')) {
            return caches.match(event.request);
        }
      });

      return cachedResponse || fetchPromise;
    })
  );
});
