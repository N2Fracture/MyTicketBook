self.addEventListener('install', (event) => {
    self.skipWaiting();
    console.log('Service Worker installing.');
});

// New snooze check on activation
self.addEventListener('activate', (event) => {
    console.log('Service Worker activating.');
    event.waitUntil(checkSnoozedNotifications());
});

self.addEventListener('fetch', event => {
    event.respondWith(fetch(event.request));
});

const DB_NAME = 'certificate-vault-db';
const CERT_STORE_NAME = 'certificates';
const SNOOZE_STORE_NAME = 'snoozed_notifications';
const DB_VERSION = 2; // Incremented DB version

function getDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = (event) => {
      console.error('Error opening DB', event);
      reject('Error opening DB');
    };
    request.onsuccess = (event) => {
      resolve(event.target.result);
    };
    request.onupgradeneeded = (event) => {
       const db = event.target.result;
       if (event.oldVersion < 1) {
         if (!db.objectStoreNames.contains(CERT_STORE_NAME)) {
           const store = db.createObjectStore(CERT_STORE_NAME, { keyPath: 'id' });
           store.createIndex('by-expiryDate', 'expiryDate');
         }
       }
       if (event.oldVersion < 2) {
          if (!db.objectStoreNames.contains(SNOOZE_STORE_NAME)) {
              db.createObjectStore(SNOOZE_STORE_NAME, { keyPath: 'id' });
          }
       }
    };
  });
}

async function checkExpirations() {
    console.log('Checking for expiring certificates...');
    const db = await getDb();
    const tx = db.transaction(CERT_STORE_NAME, 'readonly');
    const store = tx.objectStore(CERT_STORE_NAME);
    const certificates = await store.getAll();
    
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    certificates.forEach(cert => {
        if (!cert.expiryDate) return;

        const expiry = new Date(cert.expiryDate);
        const diffTime = expiry.getTime() - now.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

        let notificationBody;
        if (diffDays === 0) {
            notificationBody = `Your certificate "${cert.title}" expires today.`;
        } else if (diffDays === 7 || diffDays === 30) {
            notificationBody = `Your certificate "${cert.title}" expires in ${diffDays} days.`;
        }

        if (notificationBody) {
            self.registration.showNotification('Certificate Expiry Reminder', {
                body: notificationBody,
                icon: 'https://placehold.co/192x192/0a192f/ffffff?text=V',
                data: { certificateId: cert.id },
                actions: [
                    { action: 'snooze', title: 'Snooze' },
                    { action: 'view', title: 'View' }
                ]
            });
        }
    });
}

// New function to check for snoozed notifications
async function checkSnoozedNotifications() {
    console.log('Checking for snoozed notifications...');
    try {
        const db = await getDb();
        const tx = db.transaction(SNOOZE_STORE_NAME, 'readwrite');
        const store = tx.objectStore(SNOOZE_STORE_NAME);
        const snoozedItems = await store.getAll();

        const now = Date.now();

        for (const item of snoozedItems) {
            if (now >= item.snoozeUntil) {
                self.registration.showNotification(item.title, item.options);
                store.delete(item.id); // Clean up
            }
        }
        await tx.done;
    } catch(e) {
        console.error("Could not check snoozed notifications", e);
    }
}

self.addEventListener('periodicsync', (event) => {
    if (event.tag === 'check-expirations') {
        // Also check for snoozed notifications during the periodic sync
        event.waitUntil(Promise.all([
            checkExpirations(),
            checkSnoozedNotifications()
        ]));
    }
});


self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const certificateId = event.notification.data?.certificateId;

    if (event.action === 'snooze') {
        const title = event.notification.title;
        const options = {
            body: event.notification.body,
            icon: event.notification.icon,
            data: event.notification.data,
            actions: event.notification.actions,
            tag: event.notification.tag,
        };
        // 2 minutes for testing
        const SNOOZE_DURATION = 2 * 60 * 1000;

        // @ts-ignore
        if ('showTrigger' in Notification.prototype) {
            console.log('Using NotificationTrigger API for snooze.');
            // @ts-ignore
            const trigger = new TimestampTrigger(Date.now() + SNOOZE_DURATION);
            event.waitUntil(self.registration.showNotification(title, { ...options, showTrigger: trigger }));
        } else {
            console.log('NotificationTrigger not supported. Using IndexedDB fallback for snooze.');
            event.waitUntil(
                getDb().then(db => {
                    const tx = db.transaction(SNOOZE_STORE_NAME, 'readwrite');
                    const store = tx.objectStore(SNOOZE_STORE_NAME);
                    store.put({
                        id: `snooze-${certificateId}-${Date.now()}`,
                        snoozeUntil: Date.now() + SNOOZE_DURATION,
                        title: title,
                        options: options,
                    });
                    return tx.done;
                }).catch(e => console.error("Failed to save snooze data", e))
            );
        }
    } else { // Default action or 'view' action
        if (certificateId && certificateId !== 'test-id') {
            event.waitUntil(
                clients.openWindow(`/certificate/${encodeURIComponent(certificateId)}`)
            );
        } else {
            event.waitUntil(clients.openWindow('/'));
        }
    }
});


self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'TEST_NOTIFICATION') {
    self.registration.showNotification('Test Certificate', {
      body: 'This is a test notification.',
      icon: 'https://placehold.co/192x192/0a192f/ffffff?text=V',
      data: { certificateId: 'test-id' },
      actions: [
        { action: 'snooze', title: 'Snooze' },
        { action: 'view', title: 'View Certificate' }
      ]
    });
  }
});
