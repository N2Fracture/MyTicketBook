// A service worker for the Onyx Vault PWA.
// v2.5.0 - Full Offline Support & Expiry Notifications

const CACHE_NAME = 'onyx-vault-cache-v2.5.0';
const OFFLINE_URL = '/offline';
const DATA_CACHE_NAME = 'onyx-vault-data-v2.5.0';
const STATIC_ASSETS = [
    OFFLINE_URL,
    // It's tricky to pre-cache Next.js assets due to hashes,
    // so we'll cache them dynamically on first load.
];

self.addEventListener('install', (event) => {
    console.log('[Service Worker] Install');
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE_NAME);
        // Pre-caching critical assets
        await cache.addAll(STATIC_ASSETS);
    })());
    self.skipWaiting();
});

self.addEventListener('activate', (event) => {
    console.log('[Service Worker] Activate');
    event.waitUntil((async () => {
        // Clean up old caches
        const cacheNames = await caches.keys();
        await Promise.all(
            cacheNames.map(name => {
                if (name !== CACHE_NAME && name !== DATA_CACHE_NAME) {
                    console.log('[Service Worker] Deleting old cache:', name);
                    return caches.delete(name);
                }
            })
        );
    })());
    self.clients.claim();
});

self.addEventListener('fetch', (event) => {
    const { request } = event;

    // Handle share target POST requests
    if (request.method === 'POST' && request.url.endsWith('/add-certificate')) {
        event.respondWith((async () => {
            try {
                const formData = await request.formData();
                const file = formData.get('file');
                if (!file) {
                    // If no file, just redirect.
                     return Response.redirect('/?shared=true', 303);
                }

                const cache = await caches.open('shared-files-cache');
                await cache.put('/shared-image', new Response(file));

                return Response.redirect('/?shared=true', 303);
            } catch (error) {
                console.error('Error handling share target:', error);
                return Response.redirect('/', 303);
            }
        })());
        return;
    }

    // For navigation requests, try network first, then cache, then offline page.
    if (request.mode === 'navigate') {
        event.respondWith((async () => {
            try {
                const networkResponse = await fetch(request);
                return networkResponse;
            } catch (error) {
                console.log('[Service Worker] Fetch failed for navigation, serving from cache or offline page.');
                const cache = await caches.open(CACHE_NAME);
                const cachedResponse = await cache.match(request.url);
                if (cachedResponse) {
                    return cachedResponse;
                }
                // If nothing works, show the offline page.
                const offlinePage = await cache.match(OFFLINE_URL);
                return offlinePage;
            }
        })());
        return;
    }

    // For other assets (CSS, JS, images, fonts), use a stale-while-revalidate strategy.
    if (request.destination === 'script' || request.destination === 'style' || request.destination === 'image' || request.destination === 'font') {
        event.respondWith((async () => {
            const dataCache = await caches.open(DATA_CACHE_NAME);
            const cachedResponse = await dataCache.match(request);

            const networkFetch = fetch(request).then(networkResponse => {
                if (networkResponse.ok) {
                    dataCache.put(request, networkResponse.clone());
                }
                return networkResponse;
            }).catch(err => {
                console.log('[Service Worker] Fetch failed for asset, will rely on cache if available.', request.url);
            });

            return cachedResponse || networkFetch;
        })());
        return;
    }
});


// --- Periodic Sync for Expiry Notifications ---

// This is a simplified version of the DB and util logic for use inside the service worker.
// This avoids module import issues in the SW context.
const DB_NAME_SW = 'certificate-vault-db';
const CERTIFICATES_STORE_SW = 'certificates';

function getDaysUntilExpirySW(expiryDate) {
    if (!expiryDate || !/^\d{4}-\d{2}-\d{2}$/.test(expiryDate)) {
        return null;
    }
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const expiry = new Date(expiryDate);
    const diffTime = expiry.getTime() - today.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

async function checkExpirationsAndNotify() {
    console.log('[Service Worker] Running periodic sync for expirations...');
    try {
        const db = await self.indexedDB.open(DB_NAME_SW);

        return new Promise((resolve, reject) => {
            db.onupgradeneeded = (e) => {
              // This can happen if the sync runs before the app is opened for the first time.
              // We just resolve without doing anything. The DB will be created by the app itself.
              console.log('[Service Worker] DB upgrade needed during sync, skipping.');
              db.close();
              resolve();
            };
            db.onsuccess = async () => {
                const transaction = db.result.transaction(CERTIFICATES_STORE_SW, 'readonly');
                const store = transaction.objectStore(CERTIFICATES_STORE_SW);
                const allCertsReq = store.getAll();

                allCertsReq.onsuccess = async () => {
                    const certificates = allCertsReq.result;
                    if (!certificates) {
                        db.result.close();
                        resolve();
                        return;
                    }
                    
                    const expiringSoon = certificates.filter(c => {
                        const days = getDaysUntilExpirySW(c.expiryDate);
                        return days !== null && days >= 0 && days <= 30;
                    });
                    
                    if (expiringSoon.length > 0) {
                        for (const cert of expiringSoon) {
                            const days = getDaysUntilExpirySW(cert.expiryDate);

                            if (days !== null && [30, 7, 3, 1, 0].includes(days)) {
                                 await self.registration.showNotification('Certificate Expiring Soon!', {
                                    body: `Your certificate "${cert.title}" ${days === 0 ? 'expires today' : 'expires in ' + days + (days === 1 ? ' day' : ' days')}.`,
                                    icon: 'https://placehold.co/192x192/0a192f/ffffff?text=V',
                                    tag: `expiry-${cert.id}-${days}`,
                                    data: {
                                        url: `/certificate/${encodeURIComponent(cert.id)}`
                                    },
                                    renotify: true,
                                });
                            }
                        }
                    }
                    db.result.close();
                    resolve();
                };
                 allCertsReq.onerror = (e) => {
                    console.error('[Service Worker] Error fetching certs from IndexedDB:', e);
                    db.result.close();
                    reject(e);
                };
            };
             db.onerror = (e) => {
                console.error('[Service Worker] DB open error:', e);
                reject(e);
            };
        });

    } catch (error) {
        console.error('[Service Worker] Periodic sync failed:', error);
    }
}

self.addEventListener('periodicsync', (event) => {
    if (event.tag === 'check-expirations') {
        event.waitUntil(checkExpirationsAndNotify());
    }
});

self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    const urlToOpen = event.notification.data.url;
    if (urlToOpen) {
        event.waitUntil(
            self.clients.matchAll({
                type: "window",
                includeUncontrolled: true
            }).then((clientList) => {
                if (clientList.length > 0) {
                    let client = clientList[0];
                    for (let i = 0; i < clientList.length; i++) {
                        if (clientList[i].focused) {
                            client = clientList[i];
                        }
                    }
                    return client.focus().then(cli => cli.navigate(urlToOpen));
                }
                return self.clients.openWindow(urlToOpen);
            })
        );
    }
});
