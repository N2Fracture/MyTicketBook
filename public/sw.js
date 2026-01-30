'use strict';

const DB_NAME = 'certificate-vault-db';
const CERTIFICATES_STORE = 'certificates';
const SHARED_FILES_STORE = 'shared-files';
const DB_VERSION = 6;

// --- DB HELPERS (self-contained for SW) ---
function getDb() {
    return new Promise((resolve, reject) => {
        const request = self.indexedDB.open(DB_NAME, DB_VERSION);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => resolve(request.result);
        request.onupgradeneeded = (event) => {
            const db = event.target.result;
             if (!db.objectStoreNames.contains(CERTIFICATES_STORE)) {
                const store = db.createObjectStore(CERTIFICATES_STORE, { keyPath: 'id' });
                store.createIndex('by-title', 'title');
                store.createIndex('by-expiryDate', 'expiryDate');
            }
            if (!db.objectStoreNames.contains(SHARED_FILES_STORE)) {
                db.createObjectStore(SHARED_FILES_STORE);
            }
        };
    });
}

async function getAllCertificates() {
    const db = await getDb();
    const tx = db.transaction(CERTIFICATES_STORE, 'readonly');
    const store = tx.objectStore(CERTIFICATES_STORE);
    return store.getAll();
}

async function updateCertificate(certificate) {
    const db = await getDb();
    const tx = db.transaction(CERTIFICATES_STORE, 'readwrite');
    const store = tx.objectStore(CERTIFICATES_STORE);
    await store.put(certificate);
    return tx.complete;
}

async function saveSharedFile(dataUrl) {
    const db = await getDb();
    const tx = db.transaction(SHARED_FILES_STORE, 'readwrite');
    const store = tx.objectStore(SHARED_FILES_STORE);
    await store.put(dataUrl, 'latest-shared-file');
    return tx.complete;
}

const blobToDataURL = (blob) => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.onloadend = () => resolve(reader.result);
        reader.onerror = reject;
        reader.readAsDataURL(blob);
    });
};

// --- NOTIFICATION LOGIC ---
const DAY_IN_MS = 24 * 60 * 60 * 1000;
const NOTIFICATION_THRESHOLDS = {
    Certification: [60, 30, 7, 1],
    Orientation: [30, 7, 1]
};

function getDaysUntilExpiry(expiryDate) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const expiry = new Date(expiryDate);
    const diffTime = expiry.getTime() - today.getTime();
    return Math.ceil(diffTime / DAY_IN_MS);
}

async function processExpiries() {
    console.log('Checking for expiring certificates...');
    try {
        const certificates = await getAllCertificates();
        
        for (const cert of certificates) {
            if (!cert.expiryDate) continue;

            const daysRemaining = getDaysUntilExpiry(cert.expiryDate);
            if (daysRemaining < 0) continue;

            const thresholds = NOTIFICATION_THRESHOLDS[cert.type] || [];
            
            for (const threshold of thresholds) {
                if (daysRemaining <= threshold && !(cert.notifiedSteps || []).includes(threshold)) {
                    let title = '';
                    let body = '';

                    if (cert.type === 'Certification') {
                        title = '⚠️ Renewal Window Open';
                        body = `${cert.title} expires in ${daysRemaining} day${daysRemaining > 1 ? 's' : ''}.`;
                    } else { // Orientation
                        title = '📅 Site Reminder';
                        body = `${cert.title} expires in ${daysRemaining} day${daysRemaining > 1 ? 's' : ''}.`;
                    }
                    if (daysRemaining === 1) {
                         body = `Urgent: ${cert.title} expires tomorrow!`;
                    } else if (threshold === 60) {
                         body = `Early Warning: Your ${cert.title} certification expires in 2 months.`;
                    }

                    self.registration.showNotification(title, {
                        body: body,
                        icon: 'https://placehold.co/192x192/0a192f/ffffff?text=V',
                        data: { url: `/certificate/${encodeURIComponent(cert.id)}` },
                        actions: [
                            { action: 'view', title: 'View Certificate' }
                        ]
                    });

                    cert.notifiedSteps = cert.notifiedSteps || [];
                    cert.notifiedSteps.push(threshold);
                    await updateCertificate(cert);
                    break; 
                }
            }
        }
    } catch (error) {
        console.error('Error processing expirations in Service Worker:', error);
    }
}

// --- EVENT LISTENERS ---
self.addEventListener('install', (event) => {
    self.skipWaiting();
    console.log('Service Worker installing.');
});

self.addEventListener('activate', (event) => {
    console.log('Service Worker activating.');
    event.waitUntil(clients.claim().then(() => processExpiries()));
});

self.addEventListener('periodicsync', (event) => {
    if (event.tag === 'check-expirations') {
        event.waitUntil(processExpiries());
    }
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const urlToOpen = event.notification.data.url;
    if (urlToOpen) {
        event.waitUntil(clients.openWindow(urlToOpen));
    }
});

self.addEventListener('fetch', (event) => {
    if (event.request.method === 'POST' && new URL(event.request.url).pathname === '/add-new') {
        event.respondWith((async () => {
            try {
                const formData = await event.request.formData();
                const file = formData.get('media');

                if (file) {
                    console.log('Shared file received in Service Worker.');
                    const dataUrl = await blobToDataURL(file);
                    await saveSharedFile(dataUrl);
                    console.log('Shared file saved to DB. Redirecting...');
                    return Response.redirect('/?shared=true', 303);
                } else {
                    console.log('Share request received but no media file found.');
                    return Response.redirect('/', 303);
                }
            } catch (error) {
                console.error('Error handling share target:', error);
                return Response.redirect('/', 303);
            }
        })());
    }
});
