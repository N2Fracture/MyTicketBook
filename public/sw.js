// Use importScripts to load the idb library from a CDN
importScripts('https://cdn.jsdelivr.net/npm/idb@8/build/iife/index.js');

const DB_NAME = 'certificate-vault-db';
const CERTIFICATES_STORE = 'certificates';
const DB_VERSION = 7; 

// Simplified DB access for the worker
async function getDb() {
  // idb is now available as a global
  return idb.openDB(DB_NAME, DB_VERSION);
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(clients.claim());
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  // Intercept the POST request from the Share Target API
  if (event.request.method === 'POST' && url.pathname === '/') {
    event.respondWith((async () => {
      try {
        const formData = await event.request.formData();
        const file = formData.get('file');
        if (!file) {
          return new Response('File not found in form data.', { status: 400 });
        }
        // Store the shared file in a temporary cache
        const cache = await caches.open('shared-files-cache');
        await cache.put('/shared-image', new Response(file));
        // Redirect to the home page; the app will handle picking up the file
        return Response.redirect('/', 303);
      } catch (error) {
        console.error('Error handling shared file:', error);
        return new Response('Error processing shared file.', { status: 500 });
      }
    })());
    return;
  }

  // For other requests, you might add cache-first strategies here if needed
  event.respondWith(fetch(event.request));
});


self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'check-expirations') {
    event.waitUntil(checkAndSendNotifications());
  }
});

async function checkAndSendNotifications() {
  try {
    const db = await getDb();
    const certificates = await db.getAll(CERTIFICATES_STORE);
    const now = new Date();
    now.setHours(0, 0, 0, 0);

    for (const cert of certificates) {
      if (!cert.expiryDate) continue;

      const expiry = new Date(cert.expiryDate);
      const diffDays = Math.ceil((expiry.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));

      // Define notification ladders
      let notificationThresholds = [30, 7, 1]; // Default for Orientations
      
      const lowerText = cert.extractedText ? cert.extractedText.toLowerCase() : '';
      if (cert.type === 'Certification' && (lowerText.includes('first aid') || lowerText.includes('h2s'))) {
        notificationThresholds = [60, 30, 7, 1];
      }

      for (const days of notificationThresholds) {
        if (diffDays > 0 && diffDays <= days && !cert.notifiedSteps.includes(days)) {
          self.registration.showNotification('Certificate Expiring Soon', {
            body: `Your certificate "${cert.title}" expires in ${diffDays} days.`,
            data: { url: `/certificate/${encodeURIComponent(cert.id)}` },
            tag: `cert-expiry-${cert.id}-${days}` // Use a tag to prevent duplicate notifications
          });
          
          // Mark this notification as sent
          cert.notifiedSteps.push(days);
          await db.put(CERTIFICATES_STORE, cert);
          
          break; // Only send one notification per check
        }
      }
    }
  } catch (error) {
    console.error('Failed to check for expirations:', error);
  }
}

// Handle notification clicks
self.addEventListener('notificationclick', (event) => {
    event.notification.close();
    event.waitUntil(
        clients.openWindow(event.notification.data.url || '/')
    );
});
