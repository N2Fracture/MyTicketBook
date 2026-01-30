const DB_NAME = 'certificate-vault-db';
const CERTIFICATES_STORE = 'certificates';
const SHARED_FILES_STORE = 'shared-files';
const DB_VERSION = 6;

function openDb() {
  return new Promise((resolve, reject) => {
    const request = self.indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = (event) => {
        console.error('SW DB Error:', request.error);
        reject(request.error);
    };
    request.onsuccess = (event) => {
        resolve(event.target.result);
    };
    // Upgrade is handled by the main app thread in db.ts
  });
}

function blobToDataURL(blob) {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(reader.result);
        reader.onerror = () => reject(reader.error);
        reader.readAsDataURL(blob);
    });
}

// --- Share Target Logic ---

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  if (event.request.method === 'POST' && url.pathname === '/add-new') {
    event.respondWith(
      (async () => {
        try {
          const formData = await event.request.formData();
          const file = formData.get('media');

          if (!file) {
            return Response.redirect('/', 303);
          }
          
          const dataUrl = await blobToDataURL(file);

          const db = await openDb();
          const tx = db.transaction(SHARED_FILES_STORE, 'readwrite');
          const store = tx.objectStore(SHARED_FILES_STORE);
          store.put(dataUrl, 'latest-shared-file');
          
          await new Promise(resolve => tx.oncomplete = resolve);

          return Response.redirect('/?shared=true', 303);

        } catch (error) {
          console.error('Error handling shared file:', error);
          return Response.redirect('/', 303);
        }
      })()
    );
    return; 
  }
});


// --- Expiry Check Logic ---

const getDaysUntilExpiry = (expiryDate) => {
    if (!expiryDate) return Infinity;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const expiry = new Date(expiryDate);
    const diffTime = expiry.getTime() - today.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
};

async function processExpiries() {
    console.log('SW: Checking for expiring certificates...');
    try {
        const db = await openDb();
        const tx = db.transaction(CERTIFICATES_STORE, 'readwrite');
        const store = tx.objectStore(CERTIFICATES_STORE);
        
        const certs = await new Promise((resolve, reject) => {
            const request = store.getAll();
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });

        for (const cert of certs) {
            if (!cert.expiryDate) continue;

            const daysRemaining = getDaysUntilExpiry(cert.expiryDate);
            let threshold;
            
            const applicableThresholds = cert.type === 'Certification' 
                ? [60, 30, 7, 1, 0] 
                : [30, 7, 1, 0];

            for (const t of applicableThresholds) {
                if (daysRemaining <= t) {
                    threshold = t;
                    break;
                }
            }

            if (threshold !== undefined && cert.notifiedSteps && !cert.notifiedSteps.includes(threshold)) {
                let title;
                let body;

                if (cert.type === 'Certification') {
                    title = '⚠️ Renewal Window Open';
                    if (threshold === 1) body = `Urgent: ${cert.title} expires tomorrow!`;
                    else if (threshold === 60) body = `Early Warning: Your ${cert.title} certification expires in 2 months.`;
                    else body = `Your certification "${cert.title}" expires in about ${daysRemaining} day(s).`;
                } else { // Orientation
                    title = '📅 Site Reminder';
                    body = `Your site access for "${cert.title}" expires in ${daysRemaining <= 0 ? 'today' : `${daysRemaining} day(s)`}.`;
                }
                if(daysRemaining <= 0) {
                   if (cert.type === 'Certification') body = `Your certification "${cert.title}" expired today.`;
                   else body = `Your site access for "${cert.title}" expired today.`;
                }
                
                self.registration.showNotification(title, {
                    body: body,
                    icon: 'https://placehold.co/192x192/0a192f/ffffff?text=V',
                    data: { certificateId: cert.id },
                });

                cert.notifiedSteps.push(threshold);
                store.put(cert);
            }
        }
        
        return new Promise(resolve => tx.oncomplete = resolve);
    } catch (error) {
        console.error('Error processing expirations:', error);
    }
}

// --- Service Worker Lifecycle ---

self.addEventListener('install', () => {
    self.skipWaiting();
    console.log('Service Worker installed');
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        (async () => {
            await self.clients.claim();
            console.log('Service Worker activated, checking expiries.');
            await processExpiries();
        })()
    );
});

self.addEventListener('periodicsync', (event) => {
    if (event.tag === 'check-expirations') {
        console.log('SW waking up for periodic sync: check-expirations');
        event.waitUntil(processExpiries());
    }
});

self.addEventListener('notificationclick', (event) => {
    const notification = event.notification;
    notification.close();

    const certId = notification.data?.certificateId;

    if (certId) {
        const urlToOpen = new URL(`/certificate/${encodeURIComponent(certId)}`, self.location.origin).href;

        event.waitUntil(
            clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
                for (const client of clientList) {
                    if (new URL(client.url).pathname === new URL(urlToOpen).pathname && 'focus' in client) {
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
