// public/sw.js

// Must be a separate file, not a module.
// So we use importScripts to load libraries.
importScripts('https://cdn.jsdelivr.net/npm/idb@8/build/iife/index-min.js');

const DB_NAME = 'certificate-vault-db';
const STORE_NAME = 'certificates';
const DB_VERSION = 1;

// Helper to get days until expiry
const getDaysUntilExpiry = (expiryDate) => {
    if (!expiryDate) return Infinity;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const expiry = new Date(expiryDate);
    const diffTime = expiry.getTime() - today.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};

async function checkExpirationsAndNotify() {
  console.log('Service Worker: Checking for expiring certificates...');
  try {
    const db = await self.idb.openDB(DB_NAME, DB_VERSION);
    const certificates = await db.getAll(STORE_NAME);

    const expiringCerts = certificates.filter(cert => {
        const days = getDaysUntilExpiry(cert.expiryDate);
        return days === 30 || days === 7 || days === 1 || days === 0;
    });

    expiringCerts.forEach(cert => {
        const days = getDaysUntilExpiry(cert.expiryDate);
        let message;
        if (days === 0) {
            message = `Your certificate "${cert.title}" expires today!`;
        } else if (days === 1) {
            message = `Your certificate "${cert.title}" expires tomorrow.`;
        } else {
            message = `Your certificate "${cert.title}" expires in ${days} days.`;
        }

        self.registration.showNotification('Certificate Expiry Alert', {
            body: message,
            icon: '/icon-192x192.png',
            badge: '/icon-192x192.png', // A badge for the notification bar
            vibrate: [200, 100, 200],
            data: {
                certificateId: cert.id,
            },
            actions: [
                { action: 'snooze', title: 'Snooze (2h)' },
                { action: 'view', title: 'View Certificate' },
            ]
        });
    });
  } catch (error) {
    console.error('Service Worker: Failed to check expirations.', error);
  }
}


// Listener for periodic background sync
self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'check-expirations') {
    event.waitUntil(checkExpirationsAndNotify());
  }
});

// Fallback for browsers that don't support periodicsync
// We can use a push event to trigger the check.
self.addEventListener('push', (event) => {
    console.log('Service Worker: Push received.');
    event.waitUntil(checkExpirationsAndNotify());
});


// Listener for notification clicks
self.addEventListener('notificationclick', (event) => {
  const notification = event.notification;
  const action = event.action;
  const certId = notification.data.certificateId;
  
  notification.close();

  if (action === 'snooze') {
    console.log('Snoozing notification...');
    // This is a simplified snooze. A real implementation would be more robust.
    setTimeout(() => {
       self.registration.showNotification('Reminder: Certificate Expiring', {
           body: notification.body,
           icon: notification.icon,
           badge: notification.badge,
           data: notification.data,
           actions: notification.actions
       })
    }, 2 * 60 * 60 * 1000); // 2 hours
  } else {
    // Default action or 'view' action
    const urlToOpen = new URL(`/certificate/${certId}`, self.location.origin).href;

    event.waitUntil(
        self.clients.matchAll({
            type: 'window',
            includeUncontrolled: true
        }).then((clientList) => {
            if (clientList.length > 0) {
                let client = clientList.find(c => c.url === urlToOpen);
                if (client) {
                    return client.focus();
                }
                client = clientList[0];
                return client.navigate(urlToOpen).then(c => c.focus());
            }
            return self.clients.openWindow(urlToOpen);
        })
    );
  }
});
