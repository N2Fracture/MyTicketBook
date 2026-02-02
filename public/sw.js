// Using 'self' to refer to the service worker's global scope.
self.importScripts('https://unpkg.com/idb@8.0.0/build/iife/index-min.js');

const CACHE_NAME = 'certificate-vault-cache-v1';
const DB_NAME = 'certificate-vault-db';
const CERTIFICATES_STORE = 'certificates';
const DB_VERSION = 7;

// A list of files to cache on install
const urlsToCache = [
  '/',
];

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        return cache.addAll(urlsToCache);
      })
  );
});

self.addEventListener('activate', (event) => {
  const cacheWhitelist = [CACHE_NAME];
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((cacheName) => {
          if (cacheWhitelist.indexOf(cacheName) === -1) {
            return caches.delete(cacheName);
          }
        })
      );
    })
  );
  return self.clients.claim();
});


self.addEventListener('fetch', (event) => {
    // Share target handler
    if (event.request.method === 'POST' && new URL(event.request.url).pathname === '/add-certificate') {
        event.respondWith((async () => {
            try {
                const formData = await event.request.formData();
                const file = formData.get('file');
                if (!file) {
                    return Response.redirect('/', 303);
                }
                const cache = await caches.open('shared-files-cache');
                await cache.put('/shared-image', new Response(file));
                return Response.redirect('/?shared=true', 303);
            } catch (e) {
                console.error('Share target failed', e);
                return Response.redirect('/', 303);
            }
        })());
        return;
    }

    // Network-first strategy for navigation, cache-first for other assets
    if (event.request.mode === 'navigate') {
        event.respondWith(
            fetch(event.request).catch(() => caches.match('/'))
        );
        return;
    }

    event.respondWith(
        caches.match(event.request)
        .then((response) => {
            return response || fetch(event.request);
        })
    );
});


self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const urlToOpen = new URL(self.location.origin).href;

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      if (clientList.length > 0) {
        let client = clientList[0];
        for (let i = 0; i < clientList.length; i++) {
          if (clientList[i].focused) {
            client = clientList[i];
          }
        }
        client.focus();
        return client.navigate(urlToOpen);
      }
      return self.clients.openWindow(urlToOpen);
    })
  );
});


// --- Periodic Sync for Expiry Check ---

function getDaysUntilExpiry(expiryDate) {
    if (!expiryDate || !/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) {
        return null;
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const expiry = new Date(expiryDate);
    
    const diffTime = expiry.getTime() - today.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

async function checkExpirationsAndNotify() {
  try {
    const db = await self.idb.openDB(DB_NAME, DB_VERSION);
    const certs = await db.getAll(CERTIFICATES_STORE);
    
    const expiringSoon = [];

    for (const cert of certs) {
        const days = getDaysUntilExpiry(cert.expiryDate);
        const notifySteps = [30, 7, 1, 0];
        if (days !== null && notifySteps.includes(days) && !(cert.notifiedSteps || []).includes(days)) {
             expiringSoon.push({ ...cert, days });
        }
    }
    
    if (expiringSoon.length > 0) {
      const title = expiringSoon.length === 1 
        ? `"${expiringSoon[0].title}" is expiring soon`
        : `${expiringSoon.length} certificates are expiring soon`;
        
      const body = expiringSoon.length === 1
        ? `It expires in ${expiringSoon[0].days} day(s).`
        : `Check your vault for details.`;

      await self.registration.showNotification(title, {
        body,
        icon: 'https://placehold.co/192x192/0a192f/ffffff?text=V',
        tag: 'certificate-expiry',
        renotify: true,
      });

      const tx = db.transaction(CERTIFICATES_STORE, 'readwrite');
      const store = tx.objectStore(CERTIFICATES_STORE);
      for (const cert of expiringSoon) {
          const certFromDb = await store.get(cert.id);
          if (certFromDb) {
            if (!certFromDb.notifiedSteps) certFromDb.notifiedSteps = [];
            certFromDb.notifiedSteps.push(cert.days);
            await store.put(certFromDb);
          }
      }
      await tx.done;
    }
  } catch(e) {
    console.error("Error checking expirations:", e);
  }
}

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'check-expirations') {
    event.waitUntil(checkExpirationsAndNotify());
  }
});
