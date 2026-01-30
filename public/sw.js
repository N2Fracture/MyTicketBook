import { openDB } from 'idb';

const DB_NAME = 'certificate-vault-db';
const CERTIFICATES_STORE = 'certificates';
const SHARED_FILES_STORE = 'shared-files';
const DB_VERSION = 6;

async function getDb() {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db, oldVersion) {
      if (oldVersion < 1) {
        const store = db.createObjectStore(CERTIFICATES_STORE, { keyPath: 'id' });
        store.createIndex('by-title', 'title');
        store.createIndex('by-expiryDate', 'expiryDate');
      }
      if (oldVersion < 4) {
        if (db.objectStoreNames.contains('snoozed-notifications')) {
          db.deleteObjectStore('snoozed-notifications');
        }
        if (db.objectStoreNames.contains('pending-notifications')) {
          db.deleteObjectStore('pending-notifications');
        }
      }
      if (oldVersion < 5) {
        if (db.objectStoreNames.contains(CERTIFICATES_STORE)) {
          db.objectStore(CERTIFICATES_STORE).clear();
        }
      }
       if (oldVersion < 6) {
        db.createObjectStore(SHARED_FILES_STORE);
      }
    },
  });
}

const NOTIFICATION_THRESHOLDS = {
    'Certification': [60, 30, 7, 1],
    'Orientation': [30, 7, 1],
};

function getDaysUntil(expiryDate) {
    if (!expiryDate) return Infinity;
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const expiry = new Date(expiryDate);
    expiry.setHours(0, 0, 0, 0);
    const diffTime = expiry.getTime() - today.getTime();
    return Math.ceil(diffTime / (1000 * 60 * 60 * 24));
}

async function processExpiries() {
  console.log('Service Worker: Checking for expiring certificates...');
  const db = await getDb();
  const allCerts = await db.getAll(CERTIFICATES_STORE);
  const now = new Date();

  for (const cert of allCerts) {
    if (!cert.expiryDate) continue;

    const daysRemaining = getDaysUntil(cert.expiryDate);
    const thresholds = NOTIFICATION_THRESHOLDS[cert.type] || [];

    for (const threshold of thresholds) {
      if (daysRemaining <= threshold && !cert.notifiedSteps.includes(threshold)) {

        let message = `Your ${cert.type.toLowerCase()} "${cert.title}" expires in ${daysRemaining} days.`;
        if (threshold === 60) {
            message = `Early Warning: Your ${cert.title} certification expires in 2 months.`;
        } else if (daysRemaining <= 1) {
            message = `Urgent: ${cert.title} expires ${daysRemaining === 1 ? 'tomorrow' : 'today'}!`;
        } else if (cert.type === 'Certification') {
            message = `⚠️ Renewal Window Open: ${cert.title} expires in ${daysRemaining} days.`;
        } else if (cert.type === 'Orientation') {
            message = `📅 Site Reminder: ${cert.title} expires in ${daysRemaining} days.`;
        }
        
        self.registration.showNotification('Certificate Expiry Reminder', {
          body: message,
          icon: '/icons/icon-192x192.png',
          data: { url: `/certificate/${encodeURIComponent(cert.id)}` },
          actions: [{ action: 'view', title: 'View Certificate' }],
        });

        cert.notifiedSteps.push(threshold);
        await db.put(CERTIFICATES_STORE, cert);
        break; 
      }
    }
  }
}


self.addEventListener('activate', (event) => {
  console.log('Service Worker activating.');
  event.waitUntil(clients.claim().then(() => {
    return processExpiries();
  }));
});

self.addEventListener('periodicsync', (event) => {
  if (event.tag === 'check-expirations') {
    console.log('Periodic sync event for check-expirations');
    event.waitUntil(processExpiries());
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const urlToOpen = event.notification.data.url;
  event.waitUntil(
    clients.matchAll({ type: 'window' }).then((clientList) => {
      for (const client of clientList) {
        if (client.url === '/' && 'focus' in client) return client.focus();
      }
      if (clients.openWindow) return clients.openWindow(urlToOpen);
    })
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);

  if (event.request.method === 'POST' && url.pathname === '/add-new') {
    event.respondWith(
      (async () => {
        try {
          const formData = await event.request.formData();
          const mediaFile = formData.get('media');

          if (!mediaFile || !(mediaFile instanceof File)) {
            console.error('Share target: No media file found in form data.');
            return new Response('No media file found in form data.', { status: 400 });
          }

          const dataUrl = await new Promise((resolve, reject) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result);
            reader.onerror = (err) => reject(err);
            reader.readAsDataURL(mediaFile);
          });
          
          const db = await getDb();
          await db.put(SHARED_FILES_STORE, dataUrl, 'latest-shared-file');

          return Response.redirect('/?shared=true', 303);
        } catch (error) {
          console.error('Error handling shared file:', error);
          return Response.redirect('/', 303); // Redirect home even on error
        }
      })()
    );
  }
});
