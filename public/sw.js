const PRECACHE = 'precache-v2';
// The user has tesseract.js version ^5.1.0 in package.json
// It depends on core v4.0.3 and wasm-simd v4.0.3
const TESSERACT_VERSION = '5.1.0'; 
const TESSERACT_CORE_VERSION = '4.0.3'; 
const TESSERACT_DATA_VERSION = '1.1.0';

// List of URLs to be precached
const PRECACHE_URLS = [
    // Tesseract.js files from CDN. Caching these makes local OCR available offline.
    `https://cdn.jsdelivr.net/npm/tesseract.js@${TESSERACT_VERSION}/dist/worker.min.js`,
    `https://cdn.jsdelivr.net/npm/tesseract.js-core@${TESSERACT_CORE_VERSION}/tesseract-core.wasm.js`,
    `https://cdn.jsdelivr.net/npm/tesseract-js-data@${TESSERACT_DATA_VERSION}/eng.traineddata.gz`
];


self.addEventListener('install', event => {
    self.skipWaiting();
    event.waitUntil(
        caches.open(PRECACHE).then(cache => cache.addAll(PRECACHE_URLS))
    );
});

self.addEventListener('activate', event => {
    // Clean up old caches
    event.waitUntil(
        caches.keys().then(cacheNames => {
            return Promise.all(
                cacheNames.filter(cacheName => cacheName !== PRECACHE)
                         .map(cacheName => caches.delete(cacheName))
            );
        }).then(() => self.clients.claim())
    );
});


self.addEventListener('fetch', event => {
    // Web Share Target API interception
    if (event.request.method === 'POST' && event.request.url.endsWith('/add-new')) {
        event.respondWith(
            (async () => {
                const formData = await event.request.formData();
                const file = formData.get('media');

                if (!file) {
                    return new Response('File not found', { status: 400 });
                }

                // We need to use IndexedDB to pass the file to the app.
                // Re-implementing a small part of the db logic here.
                const dbName = 'certificate-vault-db';
                const storeName = 'shared-files';
                const dbVersion = 6;

                const dataUrl = await new Promise((resolve, reject) => {
                    const reader = new FileReader();
                    reader.onload = () => resolve(reader.result);
                    reader.onerror = () => reject(reader.error);
                    reader.readAsDataURL(file);
                });

                const openRequest = indexedDB.open(dbName, dbVersion);

                await new Promise((resolve, reject) => {
                    openRequest.onupgradeneeded = e => {
                        const db = e.target.result;
                        if (!db.objectStoreNames.contains(storeName)) {
                            db.createObjectStore(storeName);
                        }
                    };
                    openRequest.onsuccess = e => {
                        const db = e.target.result;
                        const tx = db.transaction(storeName, 'readwrite');
                        const store = tx.objectStore(storeName);
                        store.put(dataUrl, 'latest-shared-file');
                        tx.oncomplete = () => {
                            db.close();
                            resolve();
                        };
                        tx.onerror = () => {
                            db.close();
                            reject(tx.error);
                        };
                    };
                    openRequest.onerror = e => reject(openRequest.error);
                });

                return Response.redirect('/?shared=true', 303);
            })()
        );
        return;
    }

    // Cache-first strategy for Tesseract files.
    if (PRECACHE_URLS.some(url => event.request.url === url)) {
        event.respondWith(
            caches.match(event.request).then(cachedResponse => {
                if (cachedResponse) {
                    return cachedResponse;
                }
                return fetch(event.request).then(networkResponse => {
                    return caches.open(PRECACHE).then(cache => {
                        cache.put(event.request, networkResponse.clone());
                        return networkResponse;
                    });
                });
            })
        );
        return;
    }
    
    if (event.request.url.includes('check-expirations')) {
        // This would be the logic for background sync
        // For now, just respond with success.
        event.respondWith(new Response(JSON.stringify({ status: 'ok' }), { headers: { 'Content-Type': 'application/json' } }));
        return;
    }

    // For other requests, fall back to network, then cache.
    event.respondWith(
        fetch(event.request).catch(() => {
            return caches.match(event.request);
        })
    );
});
