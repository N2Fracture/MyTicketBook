// public/sw.js

const DB_NAME = 'certificate-vault-db';
const STORE_NAME = 'certificates';
const DB_VERSION = 1;

self.addEventListener('install', (event) => {
  console.log('Service Worker installing.');
});


self.addEventListener('activate', (event) => {
    event.waitUntil(clients.claim());
});

self.addEventListener('fetch', (event) => {
  // Basic fetch handler to satisfy PWA install criteria.
  // This can be expanded to implement caching strategies.
  event.respondWith(fetch(event.request));
});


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

async function checkExpirations() {
  console.log('Service Worker checking for expiring certificates...');
  try {
    const db = await getDb();
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const index = store.index('by-expiryDate');
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const in30Days = new Date(today);
    in30Days.setDate(today.getDate() + 30);

    const range = IDBKeyRange.bound(today.toISOString().split('T')[0], in30Days.toISOString().split('T')[0]);

    const request = index.getAll(range);

    request.onsuccess = () => {
      const expiringCerts = request.result;
      console.log(`Found ${expiringCerts.length} expiring certificates.`);
      
      expiringCerts.forEach(cert => {
        const expiryDate = new Date(cert.expiryDate);
        const diffTime = expiryDate.getTime() - today.getTime();
        const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
        
        let shouldNotify = false;
        let notificationBody = '';

        if (diffDays === 0) {
            shouldNotify = true;
            notificationBody = `Your certificate "${cert.title}" expires today!`;
        } else if (diffDays === 7) {
            shouldNotify = true;
            notificationBody = `Your certificate "${cert.title}" expires in 7 days.`;
        } else if (diffDays === 30) {
            shouldNotify = true;
            notificationBody = `Your certificate "${cert.title}" expires in 30 days.`;
        }

        if (shouldNotify) {
            self.registration.showNotification('Certificate Expiry Alert', {
                body: notificationBody,
                icon: 'https://placehold.co/192x192/0a192f/ffffff?text=V',
                data: {
                    certificateId: cert.id,
                },
                actions: [
                    { action: 'snooze', title: 'Snooze (2h)' },
                    { action: 'view', title: 'View Certificate' }
                ]
            });
        }
      });
    };
    request.onerror = (event) => {
        console.error("Error fetching expiring certs:", event.target.error);
    }

  } catch (error) {
    console.error('Failed to check expirations:', error);
  }
}

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'check-expirations') {
    event.waitUntil(checkExpirations());
  }
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const certificateId = event.notification.data.certificateId;

    if (event.action === 'snooze') {
        // Show notification again in 2 hours
        setTimeout(() => {
            self.registration.showNotification(event.notification.title, {
                body: event.notification.body,
                icon: event.notification.icon,
                data: event.notification.data,
                actions: event.notification.actions
            });
        }, 2 * 60 * 60 * 1000); 
    } else {
        // Open the app to the specific certificate page or home
        const urlToOpen = certificateId && certificateId !== 'test-cert-id'
            ? `/certificate/${encodeURIComponent(certificateId)}` 
            : '/';
        
        event.waitUntil(
            clients.matchAll({ type: 'window' }).then((clientList) => {
                for (const client of clientList) {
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

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'TEST_NOTIFICATION') {
    self.registration.showNotification('Test Certificate', {
      body: 'This is a test notification from your service worker.',
      icon: 'https://placehold.co/192x192/0a192f/ffffff?text=V',
      data: {
        certificateId: 'test-cert-id',
      },
      actions: [
        { action: 'snooze', title: 'Snooze (2h)' },
        { action: 'view', title: 'View Certificate' }
      ]
    });
  }
});
