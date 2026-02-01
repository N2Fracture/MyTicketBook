/// <reference lib="webworker" />

import { openDB } from 'idb';

const CACHE_NAME = 'certificate-vault-cache-v9'; // Incremented cache version
const PRECACHE_ASSETS = [
    '/',
    '/offline.html'
];

self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            return cache.addAll(PRECACHE_ASSETS);
        })
    );
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cacheName) => {
                    if (cacheName !== CACHE_NAME) {
                        return caches.delete(cacheName);
                    }
                })
            );
        })
    );
    self.clients.claim();
});

async function getDb() {
  return await openDB('certificate-vault-db', 7);
}


async function checkAndSendNotifications() {
    const db = await getDb();
    const certificates = await db.getAll('certificates');
    const now = new Date();

    for (const cert of certificates) {
        if (!cert.expiryDate) continue;

        const expiry = new Date(cert.expiryDate);
        const diffDays = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

        let notificationThresholds = [30, 7, 1]; // Default for Orientations
        const lowerText = (cert.extractedText || '').toLowerCase();
        
        if (cert.type === 'Certification' && (lowerText.includes('first aid') || lowerText.includes('h2s'))) {
            notificationThresholds = [60, 30, 7, 1];
        }

        for (const days of notificationThresholds) {
            if (diffDays > 0 && diffDays <= days && !cert.notifiedSteps.includes(days)) {
                self.registration.showNotification('Certificate Expiring Soon', {
                    body: `Your certificate "${cert.title}" expires in ${diffDays} days.`,
                    data: { url: `/certificate/${encodeURIComponent(cert.id)}` },
                    icon: 'https://placehold.co/192x192/0a192f/ffffff?text=V'
                });
                cert.notifiedSteps.push(days);
                await db.put('certificates', cert);
                break; 
            }
        }
    }
}


self.addEventListener('periodicsync', (event) => {
    if (event.tag === 'check-expirations') {
        event.waitUntil(checkAndSendNotifications());
    }
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const urlToOpen = event.notification.data.url || '/';
    event.waitUntil(
        self.clients.openWindow(urlToOpen)
    );
});


async function handleSharedFile(event) {
    const formData = await event.request.formData();
    const file = formData.get('file');

    if (file) {
        const cache = await caches.open('shared-files-cache');
        await cache.put('/shared-image', new Response(file));

        const redirectUrl = '/?shared=true';
        try {
            return Response.redirect(redirectUrl, 303);
        } catch (e) {
            console.error('Response.redirect failed, using fallback redirect.', e);
            return new Response(null, {
                status: 303,
                headers: {
                    'Location': redirectUrl,
                },
            });
        }
    }
    return fetch(event.request);
}

self.addEventListener('fetch', (event) => {
    const url = new URL(event.request.url);

    if (event.request.method === 'POST' && url.pathname === '/add-certificate') {
        return event.respondWith(handleSharedFile(event));
    }

    if (event.request.method !== 'GET') {
        return; 
    }

    event.respondWith(
        caches.match(event.request).then((cachedResponse) => {
            const fetchPromise = fetch(event.request).then(
                (networkResponse) => {
                    if (networkResponse && networkResponse.status === 200 && networkResponse.type === 'basic') {
                        const responseToCache = networkResponse.clone();
                        caches.open(CACHE_NAME).then((cache) => {
                            cache.put(event.request, responseToCache);
                        });
                    }
                    return networkResponse;
                }
            ).catch(error => {
                console.error("Service Worker Fetch Error:", error);
                return caches.match('/offline.html');
            });

            return cachedResponse || fetchPromise;
        })
    );
});
