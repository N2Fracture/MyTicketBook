/// <reference lib="webworker" />

// The service worker must be named sw.js and be located in the public folder.

const DB_NAME = 'certificate-vault-db';
const STORE_NAME = 'certificates';
const PENDING_NOTIFICATIONS_STORE_NAME = 'pending-notifications';
const DB_VERSION = 3;

function getDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = (event) => {
      const db = request.result;
      const oldVersion = event.oldVersion;

      if (oldVersion < 1) {
        if (!db.objectStoreNames.contains(STORE_NAME)) {
            const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
            store.createIndex('by-expiryDate', 'expiryDate');
        }
      }
      if (oldVersion < 3) {
         if (!db.objectStoreNames.contains(PENDING_NOTIFICATIONS_STORE_NAME)) {
            db.createObjectStore(PENDING_NOTIFICATIONS_STORE_NAME, { keyPath: 'tag' });
        }
      }
    };
  });
}

// --- Notification Logic ---

const checkExpirationsAndNotify = async () => {
  const db = await getDb();
  const tx = db.transaction(STORE_NAME, 'readonly');
  const store = tx.objectStore(STORE_NAME);
  const index = store.index('by-expiryDate');

  const today = new Date();
  const thirtyDaysFromNow = new Date(today.getTime() + 30 * 24 * 60 * 60 * 1000);
  const sevenDaysFromNow = new Date(today.getTime() + 7 * 24 * 60 * 60 * 1000);
  const oneDayFromNow = new Date(today.getTime() + 1 * 24 * 60 * 60 * 1000);

  const keyRange30 = IDBKeyRange.bound(today.toISOString().split('T')[0], thirtyDaysFromNow.toISOString().split('T')[0]);

  const expiringCerts = await index.getAll(keyRange30);

  for (const cert of expiringCerts) {
    if (!cert.expiryDate) continue;
    
    const expiryDate = new Date(cert.expiryDate);
    const diffTime = expiryDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    let title = '';
    if (diffDays === 30 || diffDays === 7 || diffDays === 1) {
       title = `Certificate "${cert.title}" is expiring in ${diffDays} day(s).`;
    }

    if (title) {
       await self.registration.showNotification(title, {
          body: 'Open Certificate Vault to view details.',
          icon: '/icons/icon-192x192.png',
          tag: cert.id, // Use certificate ID as the tag to prevent duplicates
          actions: [
            { action: 'snooze', title: 'Remind Me Tomorrow' },
            { action: 'view', title: 'View Certificate' },
          ]
       });
    }
  }
};


const checkSnoozedNotifications = async () => {
    const db = await getDb();
    const tx = db.transaction(PENDING_NOTIFICATIONS_STORE_NAME, 'readwrite');
    const store = tx.objectStore(PENDING_NOTIFICATIONS_STORE_NAME);
    const pendingNotifications = await store.getAll();

    for (const notif of pendingNotifications) {
        if (Date.now() >= notif.snoozeUntil) {
            await self.registration.showNotification(notif.title, notif.options);
            await store.delete(notif.tag); // Clean up
        }
    }
    await tx.done;
};


// --- Event Listeners ---

self.addEventListener('install', (event) => {
    // Allows the new service worker to activate immediately
    // instead of waiting for the old one to be released.
    event.waitUntil(self.skipWaiting()); 
});

self.addEventListener('activate', (event) => {
  // Take control of all pages under this service worker's scope immediately.
  event.waitUntil(
    Promise.all([
      self.clients.claim(),
      // Check for any overdue snoozed notifications right away
      checkSnoozedNotifications()
    ])
  );
});


self.addEventListener('fetch', (event) => {
  // Basic fetch handler to satisfy PWA installability criteria.
  // This can be expanded to a full caching strategy.
  event.respondWith(fetch(event.request));
});


self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'check-expirations') {
    event.waitUntil(checkExpirationsAndNotify());
  }
  if (event.tag === 'snooze-check') {
    console.log('SW Waking up to check snooze...');
    event.waitUntil(checkSnoozedNotifications());
  }
});

self.addEventListener('notificationclick', (event) => {
  const notification = event.notification;
  const action = event.action;
  const tag = notification.tag; // This is our certificate ID

  notification.close();

  if (action === 'snooze') {
     event.waitUntil((async () => {
        // For production: 24 hours
        // const SNOOZE_DELAY = 24 * 60 * 60 * 1000;
        // For testing: 1 minute
        const SNOOZE_DELAY = 1 * 60 * 1000;

        const snoozeUntil = Date.now() + SNOOZE_DELAY;
        const notificationData = {
          tag: tag,
          title: notification.title,
          options: {
              body: notification.body,
              icon: notification.icon,
              tag: tag,
              actions: notification.actions
          },
          snoozeUntil: snoozeUntil
        };

        // Try to schedule with Notification Triggers first
        // @ts-ignore
        if (self.Notification.prototype.hasOwnProperty('showTrigger')) {
            try {
                // @ts-ignore
                await self.registration.showNotification(notification.title, {
                    ...notificationData.options,
                    // @ts-ignore
                    showTrigger: new TimestampTrigger(snoozeUntil),
                });
                // It's scheduled, we're done.
                return;
            } catch (e) {
                console.log("Couldn't schedule with showTrigger, falling back to DB.", e);
            }
        }
        
        // Fallback: save to DB for periodic sync to catch
        const db = await getDb();
        const tx = db.transaction(PENDING_NOTIFICATIONS_STORE_NAME, 'readwrite');
        await tx.store.put(notificationData);
        await tx.done;

     })());
  } else { // 'view' or body click
    event.waitUntil(
      self.clients.matchAll({ type: 'window' }).then((clientsArr) => {
        const urlToOpen = new URL(`/certificate/${tag}`, self.location.origin).href;

        const client = clientsArr.find((c) => c.url === urlToOpen);

        if (client) {
          client.focus();
        } else {
          self.clients.openWindow(urlToOpen);
        }
      })
    );
  }
});

self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'TEST_NOTIFICATION') {
        self.registration.showNotification('Test Certificate', {
            body: 'This is a test notification.',
            icon: '/icons/icon-192x192.png',
            tag: 'test-notification',
            actions: [
                { action: 'snooze', title: 'Remind Me Tomorrow' },
                { action: 'view', title: 'View Certificate' },
            ]
        });
    }
});
