// The version of the database.
const DB_VERSION = 4;
const DB_NAME = 'certificate-vault-db';
const STORE_NAME = 'certificates';
const DAY_IN_MS = 24 * 60 * 60 * 1000;

const THRESHOLDS = {
    URGENT: 1,
    SOON: 7,
    UPCOMING: 30,
    EARLY: 60,
};


/**
 * Opens the IndexedDB database.
 * @returns {Promise<IDBDatabase>} A promise that resolves with the database object.
 */
function openDB(dbName, version) {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(dbName, version);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
        request.onupgradeneeded = (event) => {
             // This logic will be triggered by the main app's db.ts,
             // but we have it here as a fallback for SW updates.
            const db = event.target.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
                store.createIndex('by-title', 'title');
                store.createIndex('by-expiryDate', 'expiryDate');
            }
        };
    });
}

self.addEventListener('install', (event) => {
  console.log('Service Worker installing.');
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  console.log('Service Worker activating.');
  event.waitUntil(clients.claim());
  event.waitUntil(checkExpirations());
});


self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'check-expirations') {
    console.log('Periodic sync for expirations triggered.');
    event.waitUntil(checkExpirations());
  }
});


self.addEventListener('notificationclick', (event) => {
  const notification = event.notification;
  const action = event.action;
  notification.close();

  if (action === 'view') {
    const urlToOpen = new URL(notification.data.url, self.location.origin).href;
    event.waitUntil(
      clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
        let matchingClient = null;
        for (let i = 0; i < windowClients.length; i++) {
          if (windowClients[i].url === urlToOpen) {
            matchingClient = windowClients[i];
            break;
          }
        }
        if (matchingClient) {
          return matchingClient.focus();
        } else {
          return clients.openWindow(urlToOpen);
        }
      })
    );
  }
});

self.addEventListener('fetch', (event) => {
  // Basic fetch handler to satisfy PWA install criteria
  event.respondWith(fetch(event.request));
});

async function checkExpirations() {
    console.log('Checking for expiring certificates...');
    const db = await openDB(DB_NAME, DB_VERSION);
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const store = tx.objectStore(STORE_NAME);
    let cursor = await store.openCursor();

    while (cursor) {
        const cert = cursor.value;
        if (cert.expiryDate) {
            const now = new Date();
            now.setHours(0, 0, 0, 0);
            
            const parts = cert.expiryDate.split('-').map(p => parseInt(p, 10));
            const expiry = new Date(parts[0], parts[1] - 1, parts[2]);

            const diffTime = expiry.getTime() - now.getTime();
            const daysUntilExpiry = Math.ceil(diffTime / DAY_IN_MS);

            let currentThreshold = 0;
            if (daysUntilExpiry <= THRESHOLDS.URGENT) {
                currentThreshold = THRESHOLDS.URGENT;
            } else if (daysUntilExpiry <= THRESHOLDS.SOON) {
                currentThreshold = THRESHOLDS.SOON;
            } else if (daysUntilExpiry <= THRESHOLDS.UPCOMING) {
                currentThreshold = THRESHOLDS.UPCOMING;
            } else if (daysUntilExpiry <= THRESHOLDS.EARLY) {
                currentThreshold = THRESHOLDS.EARLY;
            }

            const lastNotified = cert.lastNotifiedThreshold || Infinity;

            // Only notify if we have a new, smaller threshold to report
            if (currentThreshold > 0 && currentThreshold < lastNotified) {
                let shouldNotify = false;
                let title = 'Certificate Reminder';
                let body = '';

                if (currentThreshold === THRESHOLDS.EARLY) {
                    if (cert.category === 'Certification') {
                        shouldNotify = true;
                        title = 'Early Warning';
                        body = `Your ${cert.title} certification expires in 2 months.`;
                    }
                } else if (currentThreshold === THRESHOLDS.UPCOMING) {
                    shouldNotify = true;
                    body = `Your certificate "${cert.title}" expires in about a month.`;
                } else if (currentThreshold === THRESHOLDS.SOON) {
                     shouldNotify = true;
                     body = `Your certificate "${cert.title}" expires in ${daysUntilExpiry} days.`;
                } else if (currentThreshold === THRESHOLDS.URGENT) {
                    shouldNotify = true;
                    title = 'Urgent Reminder';
                    body = `${cert.title} expires tomorrow!`;
                }

                if (shouldNotify) {
                    console.log(`Sending notification for ${cert.title} at ${currentThreshold} days.`);
                    await self.registration.showNotification(title, {
                        body: body,
                        icon: 'https://placehold.co/192x192/0a192f/ffffff?text=V',
                        data: {
                            url: `/certificate/${encodeURIComponent(cert.id)}`
                        },
                        actions: [{
                            action: 'view',
                            title: 'View Certificate'
                        }]
                    });

                    // Update the certificate in the DB to prevent re-notification
                    const updatedCert = { ...cert, lastNotifiedThreshold: currentThreshold };
                    await cursor.update(updatedCert);
                }
            }
        }
        cursor = await cursor.continue();
    }

    await tx.done;
    console.log('Finished checking for expiring certificates.');
}
