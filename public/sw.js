'use strict';

const DB_NAME = 'certificate-vault-db';
const CERT_STORE_NAME = 'certificates';
const PENDING_NOTIFICATIONS_STORE_NAME = 'pending-notifications';
const DB_VERSION = 3;

// 1 minute for testing. Production value would be 24 * 60 * 60 * 1000;
const SNOOZE_DELAY = 1 * 60 * 1000;

function openDb() {
    return new Promise((resolve, reject) => {
        const request = indexedDB.open(DB_NAME, DB_VERSION);
        request.onerror = (event) => reject(request.error);
        request.onsuccess = (event) => resolve(request.result);
        request.onupgradeneeded = (event) => {
            const db = request.result;
            // @ts-ignore
            const oldVersion = event.oldVersion;

            if (oldVersion < 1) {
                const certStore = db.createObjectStore(CERT_STORE_NAME, { keyPath: 'id' });
                certStore.createIndex('by-expiryDate', 'expiryDate');
            }
            if (oldVersion < 2 && db.objectStoreNames.contains('snoozed-notifications')) {
                // Clean up old store from v2 if it exists
                db.deleteObjectStore('snoozed-notifications');
            }
            if (oldVersion < 3) {
                 if (!db.objectStoreNames.contains(PENDING_NOTIFICATIONS_STORE_NAME)) {
                    // Use `tag` as the key, which is the certificate ID
                    db.createObjectStore(PENDING_NOTIFICATIONS_STORE_NAME, { keyPath: 'tag' });
                }
            }
        };
    });
}

const getDaysUntilExpiry = (expiryDateStr) => {
    if (!expiryDateStr) return Infinity;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const expiry = new Date(expiryDateStr);
    expiry.setHours(0, 0, 0, 0);
    const diffTime = expiry.getTime() - today.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};

async function checkExpirations() {
    console.log('Service Worker: Checking for expiring certificates...');
    const db = await openDb();
    const tx = db.transaction(CERT_STORE_NAME, 'readonly');
    const certs = await tx.objectStore(CERT_STORE_NAME).getAll();
    await tx.done;

    const expiringCerts = certs.filter(cert => {
        if (!cert.expiryDate) return false;
        const days = getDaysUntilExpiry(cert.expiryDate);
        return [30, 7, 1].includes(days);
    });

    for (const cert of expiringCerts) {
        const days = getDaysUntilExpiry(cert.expiryDate);
        const title = `Certificate Expiring: ${cert.title}`;
        const body = `Your certificate "${cert.title}" will expire in ${days} day(s).`;

        self.registration.showNotification(title, {
            body: body,
            icon: 'https://placehold.co/192x192/0a192f/ffffff?text=V',
            tag: cert.id,
            data: { url: `/certificate/${encodeURIComponent(cert.id)}` },
            actions: [
                { action: 'snooze', title: 'Remind Me Tomorrow' },
                { action: 'view', title: 'View Certificate' }
            ]
        });
    }
}

async function checkPendingNotifications() {
    console.log('Service Worker: Checking for snoozed notifications...');
    const db = await openDb();
    const tx = db.transaction(PENDING_NOTIFICATIONS_STORE_NAME, 'readwrite');
    const store = tx.objectStore(PENDING_NOTIFICATIONS_STORE_NAME);
    const pending = await store.getAll();
    const now = Date.now();
    
    for (const item of pending) {
        if (item.snoozeUntil <= now) {
            self.registration.showNotification(item.title, item.options);
            store.delete(item.tag);
        }
    }
    await tx.done;
}


self.addEventListener('install', event => {
    console.log('Service Worker installing.');
    self.skipWaiting();
});

self.addEventListener('activate', event => {
    console.log('Service Worker activating.');
    event.waitUntil(clients.claim().then(() => {
        return checkPendingNotifications();
    }));
});

// @ts-ignore
self.addEventListener('periodicsync', event => {
    // @ts-ignore
    if (event.tag === 'check-expirations') {
        // @ts-ignore
        event.waitUntil(Promise.all([checkExpirations(), checkPendingNotifications()]));
    }
});

self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'TEST_NOTIFICATION') {
        console.log('Service Worker: Received test notification message.');
        self.registration.showNotification('Test Certificate', {
            body: 'This is a test notification.',
            icon: 'https://placehold.co/192x192/0a192f/ffffff?text=V',
            tag: 'test-notification',
            actions: [
                { action: 'snooze', title: 'Remind Me Tomorrow' },
                { action: 'view', title: 'View' }
            ],
            data: { url: '/' }
        });
    }
});


self.addEventListener('notificationclick', event => {
    event.notification.close();
    const action = event.action;
    const notificationOptions = {
        body: event.notification.body,
        icon: event.notification.icon,
        tag: event.notification.tag,
        data: event.notification.data,
        actions: event.notification.actions,
    };


    if (action === 'snooze') {
        const snoozeUntil = Date.now() + SNOOZE_DELAY;
        console.log(`Snoozing notification ${notificationOptions.tag} until ${new Date(snoozeUntil)}`);
        
        // @ts-ignore
        if (self.Notification.prototype.hasOwnProperty('showTrigger')) {
            console.log('Using NotificationTrigger for snoozing.');
            try {
                // @ts-ignore
                self.registration.showNotification(event.notification.title, {
                    ...notificationOptions,
                    // @ts-ignore
                    showTrigger: new self.TimestampTrigger(snoozeUntil),
                });
            } catch (e) {
                console.error('Failed to use NotificationTrigger, falling back to DB.', e);
                // Fallback to DB if showTrigger fails
                openDb().then(db => {
                    const tx = db.transaction(PENDING_NOTIFICATIONS_STORE_NAME, 'readwrite');
                    tx.objectStore(PENDING_NOTIFICATIONS_STORE_NAME).put({
                        tag: notificationOptions.tag,
                        title: event.notification.title,
                        options: notificationOptions,
                        snoozeUntil: snoozeUntil
                    });
                    return tx.done;
                });
            }

        } else {
            console.log('NotificationTrigger not supported, falling back to DB.');
            openDb().then(db => {
                const tx = db.transaction(PENDING_NOTIFICATIONS_STORE_NAME, 'readwrite');
                 tx.objectStore(PENDING_NOTIFICATIONS_STORE_NAME).put({
                    tag: notificationOptions.tag,
                    title: event.notification.title,
                    options: notificationOptions,
                    snoozeUntil: snoozeUntil
                });
                return tx.done;
            });
        }
    } else { // This handles 'view' or clicking the notification body
        event.waitUntil(
            clients.matchAll({ type: 'window', includeUncontrolled: true }).then(windowClients => {
                const urlToOpen = new URL(event.notification.data.url, self.location.origin).href;
                for (let i = 0; i < windowClients.length; i++) {
                    const client = windowClients[i];
                    if (client.url === urlToOpen && 'focus' in client) {
                        return client.focus();
                    }
                }
                if (clients.openWindow) {
                    return clients.openWindow(urlToOpen);
                }
            })
        );
    }
});


self.addEventListener('fetch', (event) => {
  // A basic fetch handler to satisfy PWA installability criteria.
  event.respondWith(fetch(event.request));
});

// Fallback Polling
setInterval(checkPendingNotifications, 30 * 1000); // Check every 30 seconds
