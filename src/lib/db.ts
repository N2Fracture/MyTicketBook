'use client';

import { openDB, DBSchema, IDBPDatabase } from 'idb';
import type { Certificate } from './types';
import { initialCertificates } from './data';

const DB_NAME = 'certificate-vault-db';
const CERTIFICATES_STORE = 'certificates';
const SHARED_FILES_STORE = 'shared-files';
const DB_VERSION = 6;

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

async function getDb(): Promise<IDBPDatabase<CertificateDB>> {
  const db = await openDB<CertificateDB>(DB_NAME, DB_VERSION, {
    upgrade(db, oldVersion, newVersion, transaction) {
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
              transaction.objectStore(CERTIFICATES_STORE).clear();
          }
      }
      if (oldVersion < 6) {
        db.createObjectStore(SHARED_FILES_STORE);
      }
    },
  });
  return db;
}

export async function initializeDb() {
    const db = await getDb();
    const count = await db.count(CERTIFICATES_STORE);
    if (count === 0) {
        console.log('Initializing database with initial certificates...');
        const tx = db.transaction(CERTIFICATES_STORE, 'readwrite');
        await Promise.all(initialCertificates.map(cert => tx.store.add(cert)));
        await tx.done;
    }
}

export async function getAllCertificates(): Promise<Certificate[]> {
    const db = await getDb();
    return await db.getAll(CERTIFICATES_STORE);
}

export async function getCertificate(id: string): Promise<Certificate | undefined> {
    const db = await getDb();
    return await db.get(CERTIFICATES_STORE, id);
}

export async function addCertificate(certificate: Certificate): Promise<string> {
    const db = await getDb();
    await db.add(CERTIFICATES_STORE, certificate);
    return certificate.id;
}

export async function updateCertificate(certificate: Certificate): Promise<void> {
    const db = await getDb();
    await db.put(CERTIFICATES_STORE, certificate);
}

export async function deleteCertificate(id: string): Promise<void> {
    const db = await getDb();
    await db.delete(CERTIFICATES_STORE, id);
}


// --- Shared File Handling ---

export async function saveSharedFile(dataUrl: string) {
    const db = await getDb();
    await db.put(SHARED_FILES_STORE, dataUrl, 'latest-shared-file');
}

export async function getSharedFile(): Promise<string | undefined> {
    const db = await getDb();
    return db.get(SHARED_FILES_STORE, 'latest-shared-file');
}

export async function deleteSharedFile(): Promise<void> {
    const db = await getDb();
    await db.delete(SHARED_FILES_STORE, 'latest-shared-file');
}
