// public/sw.js

const DB_NAME = 'certificate-vault-db';
const DB_VERSION = 3;
const CERTIFICATES_STORE_NAME = 'certificates';
const PENDING_NOTIFICATIONS_STORE_NAME = 'pending-notifications';

const SNOOZE_DELAY_TEST = 60 * 1000; // 1 minute for testing
const SNOOZE_DELAY_PROD = 24 * 60 * 60 * 1000; // 24 hours

// --- IndexedDB Utility ---
// A simplified version of idb.openDB
function openDB() {
    return new Promise((resolve, reject) => {
        const request = self.indexedDB.open(DB_NAME, DB_VERSION);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
        request.onupgradeneeded = (event) => {
            const db = request.result;
            if (!db.objectStoreNames.contains(CERTIFICATES_STORE_NAME)) {
                const store = db.createObjectStore(CERTIFICATES_STORE_NAME, { keyPath: 'id' });
                store.createIndex('by-expiryDate', 'expiryDate');
            }
            if (!db.objectStoreNames.contains(PENDING_NOTIFICATIONS_STORE_NAME)) {
                db.createObjectStore(PENDING_NOTIFICATIONS_STORE_NAME, { keyPath: 'tag' });
            }
        };
    });
}

function readAllFromStore(db, storeName) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(storeName, 'readonly');
        const store = transaction.objectStore(storeName);
        const request = store.getAll();
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
    });
}
// --- End IndexedDB Utility ---


self.addEventListener('install', event => {
  console.log('Service Worker installing.');
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', event => {
  console.log('Service Worker activating.');
  event.waitUntil(
    self.clients.claim().then(() => {
      console.log('Service Worker claimed clients.');
      // On activation, check for any overdue snoozed notifications
      return checkPendingSnoozes();
    })
  );
});

self.addEventListener('fetch', event => {
    // A basic fetch handler is required for a PWA to be installable.
    // This simple pass-through strategy is fine for this app.
    event.respondWith(fetch(event.request));
});

async function checkCertificateExpirations() {
  console.log('Checking for expiring certificates...');
  const db = await openDB();
  const certs = await readAllFromStore(db, CERTIFICATES_STORE_NAME);
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  for (const cert of certs) {
    if (!cert.expiryDate) continue;

    const expiry = new Date(cert.expiryDate);
    const diffTime = expiry.getTime() - now.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

    let shouldNotify = false;
    let expiryText = '';

    if (diffDays === 30 || diffDays === 7 || diffDays === 1) {
        shouldNotify = true;
        expiryText = `expires in ${diffDays} day(s)`;
    } else if (diffDays === 0) {
        shouldNotify = true;
        expiryText = 'expires today';
    }

    if (shouldNotify) {
      console.log(`Sending notification for certificate: ${cert.title}`);
      const title = 'Certificate Expiration Reminder';
      self.registration.showNotification(title, {
          body: `Your certificate "${cert.title}" ${expiryText}.`,
          icon: 'https://placehold.co/192x192/0a192f/ffffff?text=V',
          data: { id: cert.id, url: `/certificate/${encodeURIComponent(cert.id)}` },
          actions: [
              { action: 'snooze', title: 'Remind Me Tomorrow' },
              { action: 'open', title: 'View Certificate' }
          ],
          tag: cert.id
      });
    }
  }
}

async function checkPendingSnoozes() {
  console.log('SW Waking up to check snooze...');
  try {
    const db = await openDB();
    const allPending = await readAllFromStore(db, PENDING_NOTIFICATIONS_STORE_NAME);
    const now = Date.now();
    
    const notificationsToShow = [];
    const tagsToDelete = [];

    for (const p of allPending) {
      if (p.snoozeUntil <= now) {
        notificationsToShow.push(self.registration.showNotification(p.title, p.options));
        tagsToDelete.push(p.tag);
      }
    }

    if (tagsToDelete.length > 0) {
      // Re-open transaction for writing
      const writeDb = await openDB();
      const deleteTx = writeDb.transaction(PENDING_NOTIFICATIONS_STORE_NAME, 'readwrite');
      const deletePromises = tagsToDelete.map(tag => deleteTx.objectStore(PENDING_NOTIFICATIONS_STORE_NAME).delete(tag));
      
      await Promise.all(notificationsToShow);
      await Promise.all(deletePromises);
      await new Promise(resolve => {
        deleteTx.oncomplete = resolve;
      });
      
      console.log(`Fired and cleaned up ${tagsToDelete.length} snoozed notification(s).`);
    } else {
      console.log('No snoozed notifications are due.');
    }
  } catch (error) {
      console.error('Error checking pending snoozes:', error);
  }
}


self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'check-expirations') {
    console.log('Periodic sync for expirations triggered!');
    event.waitUntil(checkCertificateExpirations());
  } else if (event.tag === 'snooze-check') {
    event.waitUntil(checkPendingSnoozes());
  }
});


self.addEventListener('notificationclick', event => {
  const certificateId = event.notification.data.id;
  
  event.notification.close();

  if (event.action === 'snooze') {
    console.log('Snooze action clicked.');
    const notificationData = { ...event.notification.data, tag: event.notification.tag };
    const snoozeUntil = Date.now() + SNOOZE_DELAY_TEST; 

    const promiseChain = (async () => {
      try {
        console.log('Storing snooze data in IndexedDB for periodic sync check.');
        const db = await openDB();
        const tx = db.transaction(PENDING_NOTIFICATIONS_STORE_NAME, 'readwrite');
        const store = tx.objectStore(PENDING_NOTIFICATIONS_STORE_NAME);
        await store.put({
            tag: notificationData.tag,
            title: event.notification.title,
            options: {
              body: event.notification.body,
              icon: event.notification.icon,
              data: notificationData,
              actions: event.notification.actions,
              tag: notificationData.tag
            },
            snoozeUntil: snoozeUntil
        });
        await new Promise(resolve => tx.oncomplete = resolve);
        console.log('Snooze data saved to DB.');
      } catch (e) {
          console.error('Failed to save snooze data to DB.', e);
      }
    })();
    event.waitUntil(promiseChain);
  } else {
    // Default action (or 'open' action)
    event.waitUntil(
      self.clients.matchAll({ type: 'window' }).then(clientList => {
        const urlToOpen = new URL(event.notification.data.url, self.location.origin).href;
        for (const client of clientList) {
          if (client.url.endsWith(urlToOpen) && 'focus' in client) {
            return client.focus();
          }
        }
        if (self.clients.openWindow) {
          return self.clients.openWindow(urlToOpen);
        }
      })
    );
  }
});


self.addEventListener('message', event => {
  if (event.data && event.data.type === 'TEST_NOTIFICATION') {
    console.log('Received test notification message.');
    self.registration.showNotification('Test Certificate', {
      body: 'This is a test notification. Snooze for 1 minute.',
      data: { id: 'test-id', url: '/' },
      actions: [
        { action: 'snooze', title: 'Remind Me Tomorrow' }
      ],
      tag: 'test-notification'
    });
  }
});
