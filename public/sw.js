importScripts('https://unpkg.com/idb@8.0.0/build/iife/index.js');

const CACHE_NAME = 'certificate-vault-cache-v8';

const PRECACHE_URLS = [
    '/',
    '/manifest.webmanifest',
];

let db;
async function getDb() {
    if (!db) {
        db = await idb.openDB('certificate-vault-db', 7);
    }
    return db;
}


self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => cache.addAll(PRECACHE_URLS))
            .then(() => self.skipWaiting())
    );
});

self.addEventListener('activate', event => {
    const currentCaches = [CACHE_NAME, 'shared-files-cache'];
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return cacheNames.filter(cacheName => !currentCaches.includes(cacheName));
        }).then(cachesToDelete => {
            return Promise.all(cachesToDelete.map(cacheToDelete => {
                return caches.delete(cacheToDelete);
            }));
        }).then(() => self.clients.claim())
    );
});


self.addEventListener('fetch', (event) => {
    const url = new URL(event.request.url);

    // 1. Handle shared files from the Web Share Target API
    if (event.request.method === 'POST' && url.pathname === '/') {
        event.respondWith(Response.redirect('/?shared=true', 303));

        event.waitUntil(async function() {
            try {
                const formData = await event.request.formData();
                const file = formData.get('file'); // 'file' is the name from manifest.ts
                if (!file) return;

                const cache = await caches.open('shared-files-cache');
                await cache.put('/shared-image', new Response(file));
            } catch (e) {
                console.error('Error handling shared file:', e);
            }
        }());
        return;
    }

    // 2. Ignore other non-GET requests (like POSTs to the AI service)
    if (event.request.method !== 'GET') {
        return;
    }

    // 3. For GET requests, use a cache-first strategy
    event.respondWith(
        caches.open(CACHE_NAME).then(async (cache) => {
            const cachedResponse = await cache.match(event.request);
            if (cachedResponse) {
                return cachedResponse;
            }

            try {
                const networkResponse = await fetch(event.request);
                if (networkResponse.ok) {
                    cache.put(event.request, networkResponse.clone());
                }
                return networkResponse;
            } catch (error) {
                console.error('Service Worker fetch failed:', error);
                return new Response('Network error', {
                    status: 408,
                    headers: { 'Content-Type': 'text/plain' },
                });
            }
        })
    );
});


self.addEventListener('periodicsync', (event) => {
    if (event.tag === 'check-expirations') {
        event.waitUntil(checkAndSendNotifications());
    }
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const urlToOpen = new URL(event.notification.data.url, self.location.origin).href;

    event.waitUntil(
        clients.matchAll({
            type: 'window',
            includeUncontrolled: true,
        }).then((clientList) => {
            if (clientList.length > 0) {
                let client = clientList[0];
                for (let i = 0; i < clientList.length; i++) {
                    if (clientList[i].focused) {
                        client = clientList[i];
                    }
                }
                return client.focus().then(c => c.navigate(urlToOpen));
            }
            return clients.openWindow(urlToOpen);
        })
    );
});


async function checkAndSendNotifications() {
  const db = await getDb();
  if (!db) return;
    
  const certificates = await db.getAll('certificates');
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  for (const cert of certificates) {
    if (!cert.expiryDate) continue;

    const expiry = new Date(cert.expiryDate);
    const diffDays = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

    let notificationThresholds;
    const lowerTitle = cert.title.toLowerCase();

    if (cert.type === 'Certification' && (lowerTitle.includes('first aid') || lowerTitle.includes('h2s'))) {
        notificationThresholds = [60, 30, 7, 1];
    } else {
        notificationThresholds = [30, 7, 1];
    }
    
    for (const days of notificationThresholds) {
      if (diffDays <= days && !cert.notifiedSteps.includes(days)) {
        
        let message = `Your certificate "${cert.title}" expires in ${diffDays} days.`;
        if (diffDays === 0) {
            message = `Your certificate "${cert.title}" expires today.`;
        } else if (diffDays < 0) {
            message = `Your certificate "${cert.title}" expired ${Math.abs(diffDays)} days ago.`;
        }
        
        self.registration.showNotification('Certificate Expiry Alert', {
          body: message,
          data: { url: `/certificate/${encodeURIComponent(cert.id)}` },
          icon: '/icon-192.png',
          badge: '/badge.png',
        });
        
        cert.notifiedSteps.push(days);
        await db.put('certificates', cert);
        
        break; 
      }
    }
  }
}
