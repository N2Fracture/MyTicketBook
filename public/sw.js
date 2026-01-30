'use strict';

// This is a tiny, self-contained IndexedDB wrapper.
// We can't use imports in the SW, so this is safer than importScripts.
function openDB(dbName, version, { upgrade }) {
    return new Promise((resolve, reject) => {
        const request = self.indexedDB.open(dbName, version);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
        request.onupgradeneeded = (event) => {
            if (upgrade) {
                upgrade(request.result, event.oldVersion, event.newVersion, request.transaction);
            }
        };
    });
}

const DB_NAME = 'certificate-vault-db';
const STORE_NAME = 'certificates';
const DB_VERSION = 5; // Must match src/lib/db.ts

// --- Utility Functions ---

function getDaysUntilExpiry(expiryDate) {
    if (!expiryDate) return Infinity;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const expiry = new Date(expiryDate);
    const diffTime = expiry.getTime() - today.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};


// --- Core Notification Logic ---

async function processExpiries() {
    console.log('Service Worker: Checking for expiring certificates...');
    try {
        const db = await openDB(DB_NAME, DB_VERSION, {});
        const tx = db.transaction(STORE_NAME, 'readwrite');
        const store = tx.objectStore(STORE_NAME);
        const allCerts = await store.getAll();

        if (!allCerts || allCerts.length === 0) {
            console.log('Service Worker: No certificates found to check.');
            return;
        }

        for (const cert of allCerts) {
            if (!cert.expiryDate) {
                continue;
            }

            const daysRemaining = getDaysUntilExpiry(cert.expiryDate);
            if (daysRemaining < 0) {
                continue; // Certificate has already expired
            }

            const thresholds = cert.type === 'Certification' ? [60, 30, 7, 1] : [30, 7, 1];

            // Find the most relevant, un-notified threshold that has been crossed
            for (const threshold of thresholds) {
                if (daysRemaining <= threshold && !(cert.notifiedSteps || []).includes(threshold)) {
                    const certTypeString = cert.type.toLowerCase();
                    let title = '';
                    let body = '';

                    if (threshold === 60) {
                        title = 'Early Warning';
                        body = `Your certification "${cert.title}" expires in 2 months.`;
                    } else if (daysRemaining === 1) {
                        title = "Urgent";
                        body = `Your ${certTypeString} "${cert.title}" expires tomorrow!`;
                    } else if (daysRemaining === 0) {
                        title = 'Urgent';
                        body = `Your ${certTypeString} "${cert.title}" expires today!`;
                    } else {
                        title = cert.type === 'Certification' ? '⚠️ Renewal Window Open' : '📅 Site Reminder';
                        body = `Your ${certTypeString} "${cert.title}" expires in ${daysRemaining} day${daysRemaining > 1 ? 's' : ''}.`;
                    }
                    
                    const notificationOptions = {
                        body: body,
                        icon: 'https://placehold.co/192x192/0a192f/ffffff?text=V',
                        data: {
                            url: `/certificate/${encodeURIComponent(cert.id)}`,
                        },
                    };

                    await self.registration.showNotification(title, notificationOptions);

                    // Update the certificate in DB to prevent re-notifying for this threshold
                    const updatedCert = {
                        ...cert,
                        notifiedSteps: [...(cert.notifiedSteps || []), threshold],
                    };
                    await store.put(updatedCert);
                    
                    console.log(`Service Worker: Sent ${threshold}-day notification for "${cert.title}".`);

                    // Break to only send one notification per certificate per check
                    break;
                }
            }
        }
        await tx.done;
    } catch (error) {
        console.error('Service Worker: Error during processExpiries():', error);
    }
}


// --- Service Worker Event Listeners ---

self.addEventListener('install', (event) => {
    console.log('Service Worker: Install event');
    event.waitUntil(self.skipWaiting()); // Activate worker immediately
});

self.addEventListener('activate', (event) => {
    console.log('Service Worker: Activate event');
    event.waitUntil(
        self.clients.claim().then(() => {
            return processExpiries();
        })
    );
});

self.addEventListener('periodicsync', (event) => {
    console.log('Service Worker: Periodic sync event received for tag:', event.tag);
    if (event.tag === 'check-expirations') {
        event.waitUntil(processExpiries());
    }
});


self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const urlToOpen = event.notification.data.url;
    
    event.waitUntil(
        clients.matchAll({ type: 'window', includeUncontrolled: true }).then((windowClients) => {
            // Check if a window is already open.
            for (const client of windowClients) {
                if (client.url.endsWith('/') && 'focus' in client) {
                    return client.focus().then(c => c.navigate(urlToOpen));
                }
            }
            // If not, open a new window.
            if (clients.openWindow) {
                return clients.openWindow(urlToOpen);
            }
        })
    );
});

self.addEventListener('fetch', (event) => {
  event.respondWith(fetch(event.request));
});
