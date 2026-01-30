// public/sw.js

// Import the IDB library using the method required for Service Workers
self.importScripts('https://unpkg.com/idb@8.0.0/build/iife/index-min.js');

const DB_NAME = 'certificate-vault-db';
const STORE_NAME = 'certificates';
const DB_VERSION = 1;

async function getDb() {
  // Use the global 'idb' object provided by the script
  return self.idb.openDB(DB_NAME, DB_VERSION);
}

const getDaysUntilExpiry = (expiryDateStr) => {
    if (!expiryDateStr) return Infinity;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    // Manually parse YYYY-MM-DD format
    const parts = expiryDateStr.split('-').map(p => parseInt(p, 10));
    const expiry = new Date(parts[0], parts[1] - 1, parts[2]);
    expiry.setHours(0, 0, 0, 0);
    const diffTime = expiry.getTime() - today.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};

async function checkExpirations() {
    try {
        const db = await getDb();
        const certificates = await db.getAll(STORE_NAME);
    
        const expiringSoon = certificates.filter(c => {
            if (!c.expiryDate) return false;
            const days = getDaysUntilExpiry(c.expiryDate);
            return days === 30 || days === 7 || days === 1 || days === 0;
        });

        const promises = expiringSoon.map(cert => {
            const days = getDaysUntilExpiry(cert.expiryDate);
            let title;
            let body;

            if (days === 0) {
                title = `"${cert.title}" expires today!`;
                body = `Renew your certificate now to maintain your credentials.`;
            } else {
                title = `"${cert.title}" is expiring soon`;
                body = `This certificate will expire in ${days} day${days > 1 ? 's' : ''}.`;
            }

            const options = {
                body: body,
                icon: 'https://placehold.co/192x192/0a192f/ffffff?text=V',
                badge: 'https://placehold.co/192x192/0a192f/ffffff?text=V',
                data: {
                    certificateId: cert.id,
                },
                actions: [
                    { action: 'snooze', title: 'Snooze (2h)' },
                    { action: 'view', title: 'View Certificate' },
                ],
            };
            return self.registration.showNotification(title, options);
        });
        await Promise.all(promises);

    } catch(e) {
        console.error('Error checking expirations in Service Worker:', e);
    }
}

self.addEventListener('periodicsync', (event) => {
    if (event.tag === 'check-expirations') {
        event.waitUntil(checkExpirations());
    }
});

// Also check when the service worker activates
self.addEventListener('activate', (event) => {
    event.waitUntil(checkExpirations());
});

self.addEventListener('notificationclick', (event) => {
    const notification = event.notification;
    const certificateId = notification.data.certificateId;
    notification.close();

    if (event.action === 'snooze') {
        // Snooze for 2 hours. Note: This is not guaranteed to execute if the device
        // terminates the service worker, but it's the simplest approach.
        setTimeout(() => {
            self.registration.showNotification(notification.title, {
                body: notification.body,
                icon: notification.icon,
                badge: notification.badge,
                data: notification.data,
                actions: notification.actions
            });
        }, 2 * 60 * 60 * 1000);
    } else {
        // This handles both the 'view' action and clicking the notification body
        event.waitUntil(
            clients.matchAll({ type: 'window' }).then((clientList) => {
                const urlToOpen = new URL(`/certificate/${encodeURIComponent(certificateId)}`, self.location.origin).href;
                
                // Check if a window is already open at the target URL and focus it
                for (const client of clientList) {
                    if (client.url === urlToOpen && 'focus' in client) {
                        return client.focus();
                    }
                }
                
                // If not, open a new window
                if (clients.openWindow) {
                    return clients.openWindow(urlToOpen);
                }
            })
        );
    }
});
