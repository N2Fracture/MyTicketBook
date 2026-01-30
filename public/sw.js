/* eslint-disable no-restricted-globals */

// Use importScripts to load the idb library
importScripts('https://unpkg.com/idb@8.0.0/build/umd.js');

const DB_NAME = 'certificate-vault-db';
const STORE_NAME = 'certificates';
const DB_VERSION = 4;


// --- Database Helper ---
async function getDb() {
  return idb.openDB(DB_NAME, DB_VERSION, {
    upgrade(db, oldVersion) {
      if (oldVersion < 1) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
            const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
            store.createIndex('by-expiryDate', 'expiryDate');
        }
      }
       if (oldVersion < 4) {
        // Clean up old stores from previous notification experiments
        if (db.objectStoreNames.contains('snoozed-notifications')) {
            db.deleteObjectStore('snoozed-notifications');
        }
        if (db.objectStoreNames.contains('pending-notifications')) {
            db.deleteObjectStore('pending-notifications');
        }
      }
    },
  });
}

self.addEventListener('install', (event) => {
  console.log('Service Worker installing.');
  // Force the waiting service worker to become the active service worker.
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  console.log('Service Worker activating.');
  // Take control of all pages under this service worker's scope.
  event.waitUntil(clients.claim());
});

self.addEventListener('fetch', (event) => {
  // This is required to make the app installable.
  // For this app, we'll just pass through network requests.
});


self.addEventListener('periodicsync', (event) => {
    if (event.tag === 'check-expirations') {
        event.waitUntil(checkExpirationsAndNotify());
    }
});

self.addEventListener('push', (event) => {
    if (event.data) {
        const data = event.data.json();
        if (data.type === 'show-notification') {
            event.waitUntil(
                self.registration.showNotification(data.title, data.options)
            );
        }
    }
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const certId = event.notification.tag;

    // Default action (clicking the notification body) or 'view' action
    event.waitUntil(
        clients.matchAll({ type: 'window' }).then((clientList) => {
            const urlToOpen = new URL(`/certificate/${certId}`, self.location.origin).href;
            // Check if there's already a tab open with the app.
            for (const client of clientList) {
                if (client.url.includes(self.location.origin) && 'focus' in client) {
                    client.navigate(urlToOpen); // Navigate the existing tab
                    return client.focus(); // and focus it.
                }
            }
            // If no tab is open, open a new one.
            if (clients.openWindow) {
                return clients.openWindow(urlToOpen);
            }
        })
    );
});

async function checkExpirationsAndNotify() {
    console.log('Checking for expiring certificates...');
    const db = await getDb();
    const certificates = await db.getAll(STORE_NAME);

    const now = new Date();
    now.setHours(0, 0, 0, 0);

    for (const cert of certificates) {
        if (!cert.expiryDate) continue;

        try {
            const expiry = new Date(cert.expiryDate);
            expiry.setHours(0,0,0,0);
            
            const diffTime = expiry.getTime() - now.getTime();
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

            let notificationTitle = '';
            let notificationBody = '';

            if (diffDays === 30 || diffDays === 7 || diffDays === 1) {
                notificationTitle = 'Certificate Expiry Reminder';
                notificationBody = `Your certificate "${cert.title}" expires in ${diffDays} day(s).`;
            } else if (diffDays === 0) {
                 notificationTitle = 'Certificate Expiry Reminder';
                 notificationBody = `Your certificate "${cert.title}" expires today.`;
            }

            if (notificationTitle) {
                const options = {
                    body: notificationBody,
                    icon: 'https://placehold.co/192x192/0a192f/ffffff?text=V',
                    tag: cert.id, // Use certificate ID as tag to prevent duplicates
                    actions: [
                        { action: 'view', title: 'View Certificate' }
                    ]
                };
                await self.registration.showNotification(notificationTitle, options);
            }
        } catch (e) {
            console.error(`Error processing certificate ${cert.id}: ${e}`);
        }
    }
}
