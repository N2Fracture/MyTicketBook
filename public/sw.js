'use strict';

const DB_NAME = 'certificate-vault-db';
const CERTIFICATES_STORE = 'certificates';
const SHARED_FILES_STORE = 'shared-files';
const DB_VERSION = 6;

// Using vanilla IndexedDB because 'idb' library is not available in sw scope.
function getDb() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = () => reject(request.error);
    request.onsuccess = () => resolve(request.result);
  });
}

async function getFromDb(storeName, key) {
    const db = await getDb();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(storeName, 'readonly');
        const store = transaction.objectStore(storeName);
        const request = store.get(key);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function getAllFromDb(storeName) {
    const db = await getDb();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(storeName, 'readonly');
        const store = transaction.objectStore(storeName);
        const request = store.getAll();
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
    });
}

async function writeToDb(storeName, value, key) {
    const db = await getDb();
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(storeName, 'readwrite');
        const store = transaction.objectStore(storeName);
        const request = store.put(value, key);
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
        transaction.oncomplete = () => resolve(true);
        transaction.onerror = () => reject(transaction.error);
    });
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    clients.claim().then(() => {
      return processExpiries();
    })
  );
});

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'check-expirations') {
    event.waitUntil(processExpiries());
  }
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method === 'POST' && url.pathname === '/add-new') {
    event.respondWith(
      (async () => {
        try {
          const formData = await event.request.formData();
          const mediaFile = formData.get('media');

          if (mediaFile && mediaFile.size > 0) {
            const dataUrl = await new Promise((resolve, reject) => {
              const reader = new FileReader();
              reader.onload = () => resolve(reader.result);
              reader.onerror = (e) => reject(e);
              reader.readAsDataURL(mediaFile);
            });
            await writeToDb(SHARED_FILES_STORE, dataUrl, 'latest-shared-file');
          }
          return Response.redirect('/?shared=true', 303);
        } catch (error) {
          console.error('Error handling shared file:', error);
          return Response.redirect('/', 303);
        }
      })()
    );
  }
});


self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const certificateId = event.notification.data.certificateId;
  const action = event.action;

  if (action === 'view' && certificateId) {
    event.waitUntil(
      clients.openWindow(`/certificate/${encodeURIComponent(certificateId)}`)
    );
  } else if (certificateId) {
     event.waitUntil(
      clients.openWindow(`/certificate/${encodeURIComponent(certificateId)}`)
    );
  }
});


function getDaysUntilExpiry(expiryDate) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const expiry = new Date(expiryDate);
    const diffTime = expiry.getTime() - today.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

async function processExpiries() {
    try {
        const certificates = await getAllFromDb(CERTIFICATES_STORE);
        if (!certificates) return;

        for (const cert of certificates) {
            if (!cert.expiryDate) continue;

            const daysRemaining = getDaysUntilExpiry(cert.expiryDate);
            if (daysRemaining < 0) continue; 

            const notificationThresholds = cert.type === 'Certification'
                ? [60, 30, 7, 1]
                : [30, 7, 1];
            
            let thresholdToNotify = null;
            for (const threshold of notificationThresholds) {
                if (daysRemaining <= threshold) {
                    if (!cert.notifiedSteps.includes(threshold)) {
                        thresholdToNotify = threshold;
                    }
                }
            }

            if (thresholdToNotify) {
                let title = '';
                let body = '';
                
                if (cert.type === 'Certification') {
                    title = '⚠️ Renewal Window Open';
                    if (thresholdToNotify === 60) body = `Early Warning: Your '${cert.title}' certification expires in 2 months.`;
                    else if (thresholdToNotify === 1) body = `Urgent: '${cert.title}' expires tomorrow!`;
                    else body = `'${cert.title}' expires in ${daysRemaining} days.`;
                } else {
                    title = '📅 Site Reminder';
                    if (thresholdToNotify === 1) body = `'${cert.title}' expires tomorrow!`;
                    else body = `'${cert.title}' expires in ${daysRemaining} days.`;
                }

                await self.registration.showNotification(title, {
                    body: body,
                    icon: 'https://placehold.co/192x192/0a192f/ffffff?text=V',
                    data: { certificateId: cert.id },
                    actions: [{ action: 'view', title: 'View Certificate' }]
                });

                cert.notifiedSteps.push(thresholdToNotify);
                await writeToDb(CERTIFICATES_STORE, cert, cert.id);
            }
        }
    } catch (error) {
        console.error('Error processing certificate expirations:', error);
    }
}
