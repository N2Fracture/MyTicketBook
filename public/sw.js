
const SHARE_CACHE = 'shared-files-cache';
const CACHE_NAME = 'certificate-vault-cache-v10'; // Incremented version to ensure update

// Minimal install event.
self.addEventListener('install', (event) => {
  self.skipWaiting();
  console.log('Service Worker: Installing...');
});

// Minimal activate event to clean up old caches.
self.addEventListener('activate', (event) => {
  const cacheWhitelist = [SHARE_CACHE, CACHE_NAME];
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheWhitelist.indexOf(cacheName) === -1) {
            console.log('Service Worker: Deleting old cache', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  self.clients.claim();
  console.log('Service Worker: Activated.');
});

// The fetch listener now ONLY handles the share_target POST request.
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // Intercept the share target POST request.
  if (event.request.method === 'POST' && url.pathname === '/add-certificate') {
    event.respondWith(
      (async () => {
        try {
          const formData = await event.request.formData();
          const file = formData.get('file'); // 'file' must match the name in the manifest.
          if (!file) {
            console.error('Service Worker: Shared file not found in form data.');
            return new Response('File not found in share data.', { status: 400 });
          }

          const cache = await caches.open(SHARE_CACHE);
          await cache.put('/shared-image', new Response(file));

          // Redirect to the home page with a query param to trigger the UI.
          const redirectUrl = new URL('/', self.location.origin);
          redirectUrl.searchParams.set('shared', 'true');
          
          return Response.redirect(redirectUrl.href, 303);

        } catch (e) {
          console.error('Service Worker: Error handling share target.', e);
          // Fallback redirect as a defensive measure.
          const redirectUrl = new URL('/', self.location.origin);
          redirectUrl.searchParams.set('shared', 'true');
          return new Response(null, {
            status: 303,
            headers: { Location: redirectUrl.href },
          });
        }
      })()
    );
    return;
  }

  // For all other requests, do nothing and let the browser handle them.
  // This prevents interference with Next.js's normal operations.
  return;
});
