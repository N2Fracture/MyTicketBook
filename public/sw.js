/// <reference lib="webworker" />
import { openDB, DBSchema } from 'idb';

declare const self: ServiceWorkerGlobalScope;

// --- DATABASE SETUP ---
const DB_NAME = 'certificate-vault-db';
const CERTIFICATES_STORE = 'certificates';
const SHARED_FILES_STORE = 'shared-files';
const DB_VERSION = 6;

interface Certificate {
  id: string;
  title: string;
  imageUrl: string;
  imageHint: string;
  extractedText: string;
  type: 'Orientation' | 'Certification';
  expiryDate?: string | null;
  pinned?: boolean;
  notifiedSteps: number[];
}

interface CertificateDB extends DBSchema {
  [CERTIFICATES_STORE]: {
    key: string;
    value: Certificate;
    indexes: { 'by-title': string; 'by-expiryDate': string };
  };
  [SHARED_FILES_STORE]: {
    key: string;
    value: string;
  };
}

async function getDb() {
  return openDB<CertificateDB>(DB_NAME, DB_VERSION);
}

// --- CACHING ---
const CACHE_NAME = 'certificate-vault-v1';
const TESSERACT_VERSION = '5.1.0';
const TESSERACT_CACHE_NAME = `tesseract-cache-${TESSERACT_VERSION}`;

const urlsToCache = [
  '/',
  '/manifest.webmanifest',
];

const tesseractAssetsToCache = [
    `https://cdn.jsdelivr.net/npm/tesseract.js@${TESSERACT_VERSION}/dist/worker.min.js`,
    `https://cdn.jsdelivr.net/npm/tesseract.js-core@${TESSERACT_VERSION}/tesseract-core.wasm.js`,
    `https://tessdata.projectnaptha.com/4.0.0_fast/eng.traineddata.gz`,
];


// --- SERVICE WORKER LIFECYCLE ---

self.addEventListener('install', (event) => {
  console.log('Service Worker: Installing...');
  event.waitUntil(
    Promise.all([
      caches.open(CACHE_NAME).then(cache => {
        console.log('SW: Caching app shell');
        return cache.addAll(urlsToCache);
      }),
      caches.open(TESSERACT_CACHE_NAME).then(cache => {
        console.log('SW: Caching Tesseract assets');
        return cache.addAll(tesseractAssetsToCache);
      })
    ]).then(() => {
      self.skipWaiting();
      console.log('Service Worker installed and assets cached.');
    })
  );
});

self.addEventListener('activate', (event) => {
  console.log('Service Worker: Activating...');
  event.waitUntil(
    Promise.all([
      processExpiries(),
      caches.keys().then(cacheNames => {
        return Promise.all(
          cacheNames.map(cacheName => {
            if (cacheName !== CACHE_NAME && cacheName !== TESSERACT_CACHE_NAME && cacheName !== 'share-cache') {
              console.log('SW: Deleting old cache:', cacheName);
              return caches.delete(cacheName);
            }
          })
        );
      })
    ]).then(() => {
        console.log('Service Worker activated.');
        return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  // --- Share Target Logic ---
  if (event.request.method === 'POST' && url.pathname === '/add-new') {
    event.respondWith(
      (async () => {
        console.log('SW: Intercepted a share POST request.');
        const formData = await event.request.formData();
        const file = formData.get('media');
        
        if (file && file instanceof File) {
            const reader = new FileReader();
            reader.onload = async (e) => {
                const dataUrl = e.target?.result;
                if (typeof dataUrl === 'string') {
                    const db = await getDb();
                    await db.put(SHARED_FILES_STORE, dataUrl, 'latest-shared-file');
                    console.log('SW: Saved shared file to DB.');
                }
            };
            reader.readAsDataURL(file);
        }
        
        return Response.redirect('/?shared=true', 303);
      })()
    );
    return;
  }
  
  // --- Tesseract Cache Logic ---
  if (tesseractAssetsToCache.some(assetUrl => url.href === assetUrl)) {
     event.respondWith(
        caches.match(event.request).then(response => {
            if (response) {
                return response;
            }
            return fetch(event.request).then(fetchResponse => {
                return caches.open(TESSERACT_CACHE_NAME).then(cache => {
                    cache.put(event.request, fetchResponse.clone());
                    return fetchResponse;
                });
            });
        })
    );
    return;
  }

  // --- Default: Network falling back to cache ---
  event.respondWith(
    caches.match(event.request).then(response => {
      return response || fetch(event.request);
    })
  );
});


// --- PERIODIC SYNC & NOTIFICATIONS ---

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'check-expirations') {
    console.log('Service Worker: Firing periodic sync for expirations.');
    event.waitUntil(processExpiries());
  }
});


async function processExpiries() {
    console.log('Checking for expiring certificates...');
    try {
        const db = await getDb();
        const allCerts = await db.getAll(CERTIFICATES_STORE);

        for (const cert of allCerts) {
            if (!cert.expiryDate || cert.expiryDate.startsWith('9999')) continue;

            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const expiry = new Date(cert.expiryDate);
            const diffTime = expiry.getTime() - today.getTime();
            const daysRemaining = Math.ceil(diffTime / (1000 * 60 * 60 * 24));

            const thresholds = cert.type === 'Certification' ? [60, 30, 7, 1] : [30, 7, 1];

            for (const threshold of thresholds) {
                if (daysRemaining <= threshold && !cert.notifiedSteps.includes(threshold)) {
                    
                    let message = `Your ${cert.type.toLowerCase()} "${cert.title}" expires in ${daysRemaining} day(s).`;
                    if (cert.type === 'Certification') {
                        message = `⚠️ Renewal Window Open: ${cert.title} expires in ${daysRemaining} days.`
                    } else {
                        message = `📅 Site Reminder: ${cert.title} expires in ${daysRemaining} days.`
                    }

                    if (threshold === 60) {
                        message = `Early Warning: Your ${cert.title} certification expires in 2 months.`
                    }
                    if (threshold === 1 && daysRemaining <= 1) {
                         message = `Urgent: ${cert.title} expires tomorrow!`
                    }

                    await self.registration.showNotification('Certificate Expiry Reminder', {
                        body: message,
                        icon: '/icons/icon-192x192.png',
                        data: { url: `/certificate/${cert.id}` }
                    });

                    cert.notifiedSteps.push(threshold);
                    await db.put(CERTIFICATES_STORE, cert);
                    console.log(`Notification sent for ${cert.title} at ${threshold} day threshold.`);
                    break; 
                }
            }
        }
    } catch (error) {
        console.error('Error processing certificate expirations:', error);
    }
}
