// public/sw.js
const DB_NAME = 'certificate-vault-db';
const STORE_NAME = 'certificates';
const DB_VERSION = 1;

function getDb() {
  return new Promise((resolve, reject) => {
    const request = self.indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () => reject("Error opening DB");
    request.onsuccess = () => resolve(request.result);
    request.onupgradeneeded = (event) => {
      const db = (event.target as IDBOpenDBRequest).result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('by-expiryDate', 'expiryDate');
      }
    };
  });
}

async function getExpiringCertificates() {
    const db = await getDb();
    const tx = db.transaction(STORE_NAME, 'readonly');
    const store = tx.objectStore(STORE_NAME);
    const index = store.index('by-expiryDate');
    
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const in30Days = new Date();
    in30Days.setDate(today.getDate() + 30);
    
    const todayStr = `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, '0')}-${String(today.getDate()).padStart(2, '0')}`;
    const in30DaysStr = `${in30Days.getFullYear()}-${String(in30Days.getMonth() + 1).padStart(2, '0')}-${String(in30Days.getDate()).padStart(2, '0')}`;

    const range = IDBKeyRange.bound(todayStr, in30DaysStr);

    return new Promise((resolve, reject) => {
        const request = index.getAll(range);
        request.onerror = () => reject("Error fetching expiring certificates");
        request.onsuccess = () => resolve(request.result);
    });
}

const showNotification = (cert) => {
    if (!cert.expiryDate) return;
    const parts = cert.expiryDate.split('-').map(p => parseInt(p, 10));
    const expiryDate = new Date(parts[0], parts[1] - 1, parts[2]);

    const today = new Date();
    today.setHours(0, 0, 0, 0);
    
    const diffTime = expiryDate.getTime() - today.getTime();
    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
    
    let body = '';
    if (diffDays < 0) {
        // This case shouldn't happen with the current query, but as a fallback
        return; 
    } else if (diffDays === 0) {
        body = `Your certificate "${cert.title}" expires today.`;
    } else {
        body = `Your certificate "${cert.title}" will expire in ${diffDays} day(s).`;
    }

    const notificationOptions = {
        body: body,
        icon: 'https://placehold.co/192x192/0a192f/ffffff?text=V',
        badge: 'https://placehold.co/72x72/0a192f/ffffff?text=V',
        actions: [
            { action: 'snooze', title: 'Snooze' },
        ],
        data: {
            certificateId: cert.id,
            certificateTitle: cert.title,
            certificateExpiry: cert.expiryDate,
            url: `/certificate/${encodeURIComponent(cert.id)}`
        },
        requireInteraction: true
    };
    self.registration.showNotification('Certificate Expiring Soon', notificationOptions);
};


self.addEventListener('periodicsync', (event) => {
    if (event.tag === 'check-expirations') {
        event.waitUntil(
            getExpiringCertificates().then(certs => {
                certs.forEach(showNotification);
            })
        );
    }
});


self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const notificationData = event.notification.data;

    if (event.action === 'snooze') {
        const snoozedCert = {
            id: notificationData.certificateId,
            title: notificationData.certificateTitle,
            expiryDate: notificationData.certificateExpiry,
        };
        // Snooze for 2 minutes for testing
        self.setTimeout(() => showNotification(snoozedCert), 2 * 60 * 1000); 
    } else {
        event.waitUntil(
            clients.matchAll({ type: 'window' }).then(clientList => {
                // Check if a client is already open
                const existingClient = clientList.find(client => {
                     const clientUrl = new URL(client.url);
                     // Check if the client is at the root or already on the certificate page
                     return clientUrl.pathname === '/' || clientUrl.pathname === notificationData.url;
                });

                if (existingClient) {
                    return existingClient.navigate(notificationData.url).then(client => client.focus());
                }
                
                if (clients.openWindow) {
                    return clients.openWindow(notificationData.url);
                }
            })
        );
    }
});

self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'TEST_NOTIFICATION') {
        const testCert = {
            id: 'test-id-12345',
            title: 'Test Certificate',
            expiryDate: new Date(new Date().getTime() + 24 * 60 * 60 * 1000).toISOString().split('T')[0],
        };
        showNotification(testCert);
    }
});

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('fetch', (event) => {
  event.respondWith(fetch(event.request));
});
