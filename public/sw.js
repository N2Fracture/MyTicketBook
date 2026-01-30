

const DB_NAME = 'certificate-vault-db';
const STORE_NAME = 'certificates';
const DB_VERSION = 1;

// Using native IndexedDB to avoid external script loading issues.
function getDb() {
  return new Promise((resolve, reject) => {
    const request = self.indexedDB.open(DB_NAME, DB_VERSION);
    request.onerror = (event) => reject('Error opening IndexedDB');
    request.onsuccess = (event) => resolve(event.target.result);
    // onupgradeneeded is handled by the main application code.
  });
}

async function getAllCertsFromDb(db) {
    return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, 'readonly');
        const store = transaction.objectStore(STORE_NAME);
        const request = store.getAll();
        request.onerror = (event) => reject('Error fetching all certificates from DB.');
        request.onsuccess = (event) => resolve(event.target.result);
    });
}

async function getCertFromDb(db, id) {
     return new Promise((resolve, reject) => {
        const transaction = db.transaction(STORE_NAME, 'readonly');
        const store = transaction.objectStore(STORE_NAME);
        const request = store.get(id);
        request.onerror = (event) => reject(`Error fetching certificate ${id} from DB.`);
        request.onsuccess = (event) => resolve(event.target.result);
    });
}


async function checkExpirations() {
    console.log('Checking for expiring certificates...');
    try {
        const db = await getDb();
        const allCerts = await getAllCertsFromDb(db);

        const now = new Date();
        now.setHours(0, 0, 0, 0);

        for (const cert of allCerts) {
            if (!cert.expiryDate) continue;

            const parts = cert.expiryDate.split('-').map(p => parseInt(p, 10));
            const expiry = new Date(parts[0], parts[1] - 1, parts[2]);
            expiry.setHours(0,0,0,0);

            const diffTime = expiry.getTime() - now.getTime();
            const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

            if (diffDays >= 0 && (diffDays <= 1 || diffDays === 7 || diffDays === 30)) {
                showNotification(cert, diffDays);
            }
        }
    } catch (e) {
        console.error('Failed to check certificate expirations:', e);
    }
}

function showNotification(cert, daysUntilExpiry) {
    const title = 'Certificate Expiring Soon!';
    const body = daysUntilExpiry > 0 ? `${cert.title} will expire in ${daysUntilExpiry} day(s).` : `${cert.title} expires today.`;
    const options = {
        body: body,
        icon: 'https://placehold.co/192x192/0a192f/ffffff?text=V',
        data: { certificateId: cert.id },
        actions: [
            { action: 'snooze', title: 'Snooze (2 hours)' },
            { action: 'view', title: 'View Certificate' }
        ]
    };
    self.registration.showNotification(title, options);
}

self.addEventListener('periodicsync', (event) => {
    if (event.tag === 'check-expirations') {
        event.waitUntil(checkExpirations());
    }
});

self.addEventListener('push', (event) => {
    event.waitUntil(checkExpirations());
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const certId = event.notification.data.certificateId;
    const action = event.action;

    if (action === 'snooze') {
        const snoozeTime = 2 * 60 * 60 * 1000; // 2 hours
        console.log(`Snoozing notification for certificate ${certId} for 2 hours.`);
        // Note: setTimeout is not reliable in service workers for long durations
        // as the worker may be terminated. This is a best-effort implementation.
        setTimeout(async () => {
            try {
                const db = await getDb();
                const cert = await getCertFromDb(db, certId);
                if (cert && cert.expiryDate) {
                    const parts = cert.expiryDate.split('-').map(p => parseInt(p, 10));
                    const expiry = new Date(parts[0], parts[1] - 1, parts[2]);
                    const now = new Date();
                    const diffTime = expiry.getTime() - now.getTime();
                    const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
                    showNotification(cert, diffDays);
                }
            } catch (e) {
                console.error('Error showing snoozed notification:', e);
            }
        }, snoozeTime);

    } else { // 'view' or body click
        const urlToOpen = new URL(`/certificate/${encodeURIComponent(certId)}`, self.location.origin).href;

        event.waitUntil(
            self.clients.matchAll({
                type: 'window',
                includeUncontrolled: true
            }).then((clientList) => {
                if (clientList.length > 0) {
                    let client = clientList[0];
                    for (let i = 0; i < clientList.length; i++) {
                        if (clientList[i].focused) {
                            client = clientList[i];
                        }
                    }
                    return client.focus().then(c => c.navigate(urlToOpen));
                }
                return self.clients.openWindow(urlToOpen);
            })
        );
    }
});
