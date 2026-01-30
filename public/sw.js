// This service worker handles background tasks like notifications and web share targets.

const DB_NAME = 'certificate-vault-db';
const CERTIFICATES_STORE = 'certificates';
const DB_VERSION = 7;
const SHARE_CACHE_NAME = 'shared-files-cache';
const SHARED_IMAGE_KEY = '/shared-image';

/**
 * Provides a promise-based interface to IndexedDB.
 * This is a raw implementation to avoid external dependencies in the service worker.
 */
const idb = {
    open: () => new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
    }),
    getAll: (db) => new Promise((resolve, reject) => {
        const transaction = db.transaction(CERTIFICATES_STORE, 'readonly');
        const store = transaction.objectStore(CERTIFICATES_STORE);
        const request = store.getAll();
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
    }),
    put: (db, item) => new Promise((resolve, reject) => {
        const transaction = db.transaction(CERTIFICATES_STORE, 'readwrite');
        const store = transaction.objectStore(CERTIFICATES_STORE);
        const request = store.put(item);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
    }),
};

// Standard service worker lifecycle events
self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(clients.claim());
});

/**
 * Intercepts fetch requests. Specifically used to handle POST requests from the Web Share Target API.
 */
self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  // Check if it's a share request to the root URL
  if (event.request.method === 'POST' && url.pathname === '/') {
    event.respondWith(
      (async () => {
        const formData = await event.request.formData();
        const file = formData.get('file');

        if (file) {
          const cache = await caches.open(SHARE_CACHE_NAME);
          const response = new Response(file, {
            headers: { 'Content-Type': file.type, 'Content-Length': file.size },
          });
          await cache.put(SHARED_IMAGE_KEY, response);
        }
        
        // Redirect to the home page to process the shared image
        return Response.redirect('/', 303);
      })()
    );
  }
});

/**
 * Handles periodic background sync events to check for certificate expirations.
 */
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'check-expirations') {
    event.waitUntil(checkAndSendNotifications());
  }
});

/**
 * Handles clicks on notifications, focusing or opening the app to the relevant certificate.
 */
self.addEventListener('notificationclick', event => {
    event.notification.close();
    const urlToOpen = event.notification.data.url || '/';
    event.waitUntil(
        clients.matchAll({
            type: 'window',
            includeUncontrolled: true
        }).then(clientList => {
            if (clientList.length > 0) {
                let client = clientList[0];
                for (let i = 0; i < clientList.length; i++) {
                    if (clientList[i].focused) {
                        client = clientList[i];
                    }
                }
                client.navigate(urlToOpen);
                return client.focus();
            }
            return clients.openWindow(urlToOpen);
        })
    );
});

/**
 * Checks all certificates in the database and sends notifications for those nearing expiry.
 */
async function checkAndSendNotifications() {
  const db = await idb.open();
  const certificates = await idb.getAll(db);
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  for (const cert of certificates) {
    if (!cert.expiryDate) continue;

    const expiry = new Date(cert.expiryDate);
    const diffDays = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    if (diffDays < 0) continue;

    const lowerTitle = cert.title.toLowerCase();
    const isSpecialCert = (lowerTitle.includes('first aid') || lowerTitle.includes('h2s')) && cert.type === 'Certification';
    
    const notificationThresholds = isSpecialCert
        ? [60, 30, 7, 1]  // Ladder for special certifications
        : [30, 7, 1];     // Ladder for all other types

    for (const days of notificationThresholds) {
      if (diffDays <= days && !(cert.notifiedSteps || []).includes(days)) {
        
        let message = `Your "${cert.title}" certificate expires in ${diffDays} day${diffDays > 1 ? 's' : ''}.`;
        if (diffDays === 0) {
          message = `Your "${cert.title}" certificate expires today.`;
        }

        self.registration.showNotification('Certificate Expiring Soon', {
          body: message,
          data: { url: `/certificate/${encodeURIComponent(cert.id)}` },
          icon: 'https://placehold.co/192x192/0a192f/ffffff?text=V'
        });
        
        if (!cert.notifiedSteps) {
            cert.notifiedSteps = [];
        }
        cert.notifiedSteps.push(days);
        await idb.put(db, cert);
        
        break; // Only send one notification per check to avoid spamming the user
      }
    }
  }
}
