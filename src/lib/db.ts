'use client';

import { openDB, DBSchema, IDBPDatabase } from 'idb';
import type { Certificate } from './types';
import { initialCertificates } from './data';

const DB_NAME = 'certificate-vault-db';
const STORE_NAME = 'certificates';
const PENDING_NOTIFICATIONS_STORE_NAME = 'pending-notifications';
const DB_VERSION = 3;

interface CertificateDB extends DBSchema {
  [STORE_NAME]: {
    key: string;
    value: Certificate;
    indexes: { 'by-title': string; 'by-expiryDate': string };
  };
  [PENDING_NOTIFICATIONS_STORE_NAME]: {
    key: string; // certificate id (tag)
    value: {
      tag: string;
      title: string;
      options: any; // NotificationOptions are complex, 'any' is fine for this client-side DB schema
      snoozeUntil: number;
    };
  }
}

async function getDb(): Promise<IDBPDatabase<CertificateDB>> {
  const db = await openDB<CertificateDB>(DB_NAME, DB_VERSION, {
    upgrade(db, oldVersion, newVersion, transaction) {
      if (oldVersion < 1) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('by-title', 'title');
        store.createIndex('by-expiryDate', 'expiryDate');
      }
       if (oldVersion > 0 && oldVersion < 3) {
        // This store was created incorrectly in v2, let's remove it if it exists
        if(db.objectStoreNames.contains('snoozed-notifications')) {
          db.deleteObjectStore('snoozed-notifications');
        }
      }
      if (oldVersion < 3) {
        if (!db.objectStoreNames.contains(PENDING_NOTIFICATIONS_STORE_NAME)) {
            // keyPath is 'tag' which will be the certificate ID string.
            db.createObjectStore(PENDING_NOTIFICATIONS_STORE_NAME, { keyPath: 'tag' });
        }
      }
    },
  });
  return db;
}

export async function initializeDb() {
    const db = await getDb();
    const count = await db.count(STORE_NAME);
    if (count === 0) {
        console.log('Initializing database with initial certificates...');
        const tx = db.transaction(STORE_NAME, 'readwrite');
        await Promise.all(initialCertificates.map(cert => tx.store.add(cert)));
        await tx.done;
    }
}

export async function getAllCertificates(): Promise<Certificate[]> {
    const db = await getDb();
    return await db.getAll(STORE_NAME);
}

export async function getCertificate(id: string): Promise<Certificate | undefined> {
    const db = await getDb();
    return await db.get(STORE_NAME, id);
}

export async function addCertificate(certificate: Certificate): Promise<string> {
    const db = await getDb();
    await db.add(STORE_NAME, certificate);
    return certificate.id;
}

export async function updateCertificate(certificate: Certificate): Promise<void> {
    const db = await getDb();
    await db.put(STORE_NAME, certificate);
}

export async function deleteCertificate(id: string): Promise<void> {
    const db = await getDb();
    await db.delete(STORE_NAME, id);
}
