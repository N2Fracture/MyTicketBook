// Use importScripts to load the idb library
importScripts('https://cdn.jsdelivr.net/npm/idb@7/build/iife/index.js');

const PRECACHE_ASSETS = [
    '/',
    '/manifest.webmanifest',
];

const SHARE_TARGET_CACHE = 'shared-files-cache';

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open('precache-v1').then((cache) => {
            console.log('Service Worker: Caching pre-cache assets');
            return cache.addAll(PRECACHE_ASSETS);
        })
    );
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', (event) => {
    const url = new URL(event.request.url);

    // Handle share target POST requests and redirect.
    if (event.request.method === 'POST' && url.pathname === '/') {
        event.respondWith(
            (async () => {
                const formData = await event.request.formData();
                const file = formData.get('file');
                if (file) {
                    const cache = await caches.open(SHARE_TARGET_CACHE);
                    await cache.put('/shared-image', new Response(file));
                }
                return Response.redirect('/', 303);
            })()
        );
        return;
    }

    // Ignore non-GET requests. This prevents interference with API calls (e.g., to Gemini).
    if (event.request.method !== 'GET') {
        return; // Let the browser handle it.
    }

    // For GET requests, use a cache-first strategy, with network fallback and dynamic caching.
    event.respondWith(
        caches.open('precache-v1').then(async (cache) => {
            // Try to get the response from the cache.
            const cachedResponse = await cache.match(event.request);
            if (cachedResponse) {
                return cachedResponse;
            }

            // If it's not in the cache, try to fetch it from the network.
            try {
                const networkResponse = await fetch(event.request);
                
                // If the fetch is successful, clone the response and store it in the cache.
                if (networkResponse && networkResponse.status === 200 && networkResponse.type !== 'opaque') {
                    cache.put(event.request, networkResponse.clone());
                }

                return networkResponse;
            } catch (error) {
                console.error('Service Worker: Fetch failed.', error);
                // If the network fails, we let the browser handle it, which will show the default offline error.
            }
        })
    );
});


async function getDb() {
  // idb is globally available via importScripts
  return idb.openDB('certificate-vault-db', 7);
}

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'check-expirations') {
    event.waitUntil(checkAndSendNotifications());
  }
});


async function checkAndSendNotifications() {
  const db = await getDb(); 
  const certificates = await db.getAll('certificates');
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  for (const cert of certificates) {
    if (!cert.expiryDate) continue;

    const expiry = new Date(cert.expiryDate);
    const diffDays = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    
    let notificationThresholds = [30, 7, 1];
    const lowerTitle = cert.title.toLowerCase();

    if (cert.type === 'Certification' && (lowerTitle.includes('first aid') || lowerTitle.includes('h2s'))) {
        notificationThresholds = [60, 30, 7, 1];
    }
    
    for (const days of notificationThresholds) {
      if (diffDays <= days && !cert.notifiedSteps.includes(days)) {
        self.registration.showNotification('Certificate Expiring Soon', {
          body: `Your certificate "${cert.title}" expires in ${diffDays} day(s).`,
          data: { url: `/certificate/${encodeURIComponent(cert.id)}` },
        });
        
        cert.notifiedSteps.push(days);
        await db.put('certificates', cert);
        
        break; 
      }
    }
  }
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    clients.openWindow(event.notification.data.url || '/')
  );
});
