'use strict';

const DB_NAME = 'certificate-vault-db';
const STORE_NAME = 'certificates';
const DB_VERSION = 4;

const CERTIFICATION_THRESHOLDS = [60, 30, 7, 1];
const ORIENTATION_THRESHOLDS = [30, 7, 1];


function openDb() {
    return new Promise((resolve, reject) => {
        const request = self.indexedDB.open(DB_NAME, DB_VERSION);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
                store.createIndex('by-title', 'title');
                store.createIndex('by-expiryDate', 'expiryDate');
            }
             if (db.objectStoreNames.contains('snoozed-notifications')) {
                db.deleteObjectStore('snoozed-notifications');
            }
             if (db.objectStoreNames.contains('pending-notifications')) {
                db.deleteObjectStore('pending-notifications');
            }
        };
    });
}

const getDaysUntilExpiry = (expiryDate) => {
    if (!expiryDate) return Infinity;
    const now = new Date();
    now.setHours(0, 0, 0, 0);
    const expiry = new Date(expiryDate);
    const diffTime = expiry.getTime() - now.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};

async function checkExpirations() {
    console.log('SW: Checking for expiring certificates...');
    try {
        const db = await openDb();
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const certs = await store.getAll();

        for (const cert of certs) {
            if (!cert.expiryDate) continue;

            const daysUntilExpiry = getDaysUntilExpiry(cert.expiryDate);
            if (daysUntilExpiry < 0) continue;

            const thresholds = cert.category === 'Certification'
                ? CERTIFICATION_THRESHOLDS
                : ORIENTATION_THRESHOLDS;
            
            let thresholdToSend = null;
            for (const t of thresholds) {
                 if (daysUntilExpiry <= t) {
                    thresholdToSend = t;
                } else {
                    break;
                }
            }
            
            if (thresholdToSend !== null) {
                if (!cert.notificationsSent) {
                    cert.notificationsSent = [];
                }

                if (!cert.notificationsSent.includes(thresholdToSend)) {
                    let title;
                    let body;
                    const pluralDays = daysUntilExpiry === 1 ? 'day' : 'days';

                    if (cert.category === 'Certification') {
                        title = '⚠️ Renewal Window Open';
                    } else { // Orientation
                        title = '📅 Site Reminder';
                    }

                    if (daysUntilExpiry === 0) {
                        body = `${cert.title} expires today.`;
                    } else {
                        body = `${cert.title} expires in ${daysUntilExpiry} ${pluralDays}.`;
                    }
                    
                    const options = {
                        body: body,
                        icon: 'https://placehold.co/192x192/0a192f/ffffff?text=V',
                        data: {
                            url: `/certificate/${encodeURIComponent(cert.id)}`
                        },
                        actions: [
                            { action: 'view', title: 'View Certificate' }
                        ]
                    };

                    await self.registration.showNotification(title, options);

                    cert.notificationsSent.push(thresholdToSend);
                    await store.put(cert);
                }
            }
        }
        await tx.done;
    } catch (error) {
        console.error('SW: Error checking expirations:', error);
    }
}


self.addEventListener('install', (event) => {
    console.log('SW: Install event');
    event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
    console.log('SW: Activate event');
    event.waitUntil(
        self.clients.claim().then(() => {
            return checkExpirations();
        })
    );
});

self.addEventListener('periodicsync', (event) => {
    if (event.tag === 'check-expirations') {
        console.log('SW: Periodic sync event for check-expirations');
        event.waitUntil(checkExpirations());
    }
});


self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const urlToOpen = event.notification.data.url;

    event.waitUntil(
        clients.matchAll({
            type: 'window',
            includeUncontrolled: true
        }).then((clientList) => {
            if (clientList.length > 0) {
                let client = clientList.find(c => c.url.includes(urlToOpen) && 'focus' in c);
                if (client) {
                    client.focus();
                } else {
                     client = clientList[0];
                    client.navigate(urlToOpen).then(c => c.focus());
                }
            } else {
                clients.openWindow(urlToOpen);
            }
        })
    );
});


// Basic fetch handler to satisfy PWA installability criteria
self.addEventListener('fetch', (event) => {
    return;
});
