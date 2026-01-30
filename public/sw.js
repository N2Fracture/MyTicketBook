// This service worker can't use ES6 modules, so we need to import scripts the old way.
// We are not using the idb library anymore.

const DB_NAME = 'certificate-vault-db';
const STORE_NAME = 'certificates';
const DB_VERSION = 1;

function getDb() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onerror = () => reject("Error opening DB");
        request.onsuccess = () => resolve(request.result);
        request.onupgradeneeded = (event) => {
            const db = event.target.result;
            if (!db.objectStoreNames.contains(STORE_NAME)) {
                const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
                store.createIndex('by-expiryDate', 'expiryDate');
            }
        };
    });
}


async function getExpiringCertificates() {
    const db = await getDb();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction([STORE_NAME], 'readonly');
        const store = transaction.objectStore(STORE_NAME);
        
        const today = new Date();
        today.setHours(0, 0, 0, 0);

        const thirtyDaysFromNow = new Date();
        thirtyDaysFromNow.setDate(today.getDate() + 30);

        // We need YYYY-MM-DD format for the key range.
        const todayStr = today.toISOString().split('T')[0];
        const thirtyDaysStr = thirtyDaysFromNow.toISOString().split('T')[0];

        const range = IDBKeyRange.bound(todayStr, thirtyDaysStr);
        
        // Cannot use index on getAll in this context. We'll filter manually.
        const request = store.getAll();

        request.onerror = () => reject("Error fetching certificates");
        request.onsuccess = () => {
            const allCerts = request.result;
            const expiringCerts = allCerts.filter(cert => {
                if (!cert.expiryDate) return false;
                const expiryStr = cert.expiryDate; // YYYY-MM-DD
                return expiryStr >= todayStr && expiryStr <= thirtyDaysStr;
            });
            resolve(expiringCerts);
        };
    });
}

function getDaysUntilExpiry(expiryDateStr) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    // expiryDateStr is in 'YYYY-MM-DD' format.
    // To avoid timezone issues, parse it as UTC by splitting and using Date.UTC
    const parts = expiryDateStr.split('-').map(p => parseInt(p, 10));
    const expiry = new Date(Date.UTC(parts[0], parts[1] - 1, parts[2]));
    
    // Use UTC for today's date as well for a correct diff
    const todayUtc = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), today.getUTCDate()));

    const diffTime = expiry.getTime() - todayUtc.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}


async function checkExpirationsAndNotify() {
    try {
        const certs = await getExpiringCertificates();
        for (const cert of certs) {
            if (!cert.expiryDate) continue;
            
            const daysUntil = getDaysUntilExpiry(cert.expiryDate);
            let message;
            
            if (daysUntil === 0) {
                message = `Your certificate "${cert.title}" expires today.`;
            } else if (daysUntil === 7 || daysUntil === 30) {
                 message = `Your certificate "${cert.title}" expires in ${daysUntil} days.`;
            }

            if (message) {
                 self.registration.showNotification('Certificate Expiry Reminder', {
                    body: message,
                    icon: 'https://placehold.co/192x192/0a192f/ffffff?text=V',
                    badge: 'https://placehold.co/192x192/0a192f/ffffff?text=V',
                    data: {
                        certificateId: cert.id,
                        url: `/certificate/${encodeURIComponent(cert.id)}`
                    },
                    actions: [
                        { action: 'snooze', title: 'Snooze (2 hrs)' },
                        { action: 'view', title: 'View Certificate' }
                    ]
                });
            }
        }
    } catch (error) {
        console.error('Error checking for expiring certificates:', error);
    }
}


self.addEventListener('periodicsync', (event) => {
    if (event.tag === 'check-expirations') {
        event.waitUntil(checkExpirationsAndNotify());
    }
});


self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const urlToOpen = new URL(event.notification.data.url, self.location.origin).href;

    if (event.action === 'snooze') {
        // Re-show notification in 2 hours
        setTimeout(() => {
            self.registration.showNotification('Snoozed: Expiry Reminder', {
                body: event.notification.body,
                icon: event.notification.icon,
                badge: event.notification.badge,
                data: event.notification.data,
                actions: event.notification.actions
            });
        }, 2 * 60 * 60 * 1000); 
    } else {
         event.waitUntil(
            clients.matchAll({ type: 'window' }).then(windowClients => {
                // Check if there's already a tab open with this URL.
                for (var i = 0; i < windowClients.length; i++) {
                    var client = windowClients[i];
                    if (client.url === urlToOpen && 'focus' in client) {
                        return client.focus();
                    }
                }
                // If not, open a new tab.
                if (clients.openWindow) {
                    return clients.openWindow(urlToOpen);
                }
            })
        );
    }
});

self.addEventListener('install', (event) => {
  // Bypass the waiting lifecycle stage,
  // allowing the new service worker to activate immediately.
  self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  // A basic fetch handler to satisfy the PWA installability criteria.
  // This just passes the request through to the network.
  // For a full offline experience, you would implement caching strategies here.
  event.respondWith(fetch(event.request));
});
