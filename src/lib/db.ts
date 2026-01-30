'use client';

import { openDB, DBSchema, IDBPDatabase } from 'idb';
import type { Certificate } from './types';
import { initialCertificates } from './data';

const DB_NAME = 'certificate-vault-db';
const STORE_NAME = 'certificates';
const SNOOZE_STORE_NAME = 'snoozed-notifications';
const DB_VERSION = 2;

interface CertificateDB extends DBSchema {
  [STORE_NAME]: {
    key: string;
    value: Certificate;
    indexes: { 'by-title': string; 'by-expiryDate': string };
  };
  [SNOOZE_STORE_NAME]: {
    key: number;
    value: any;
  }
}

async function getDb(): Promise<IDBPDatabase<CertificateDB>> {
  const db = await openDB<CertificateDB>(DB_NAME, DB_VERSION, {
    upgrade(db, oldVersion) {
      if (oldVersion < 1) {
        const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
        store.createIndex('by-title', 'title');
        store.createIndex('by-expiryDate', 'expiryDate');
      }
      if (oldVersion < 2) {
        db.createObjectStore(SNOOZE_STORE_NAME, { keyPath: 'id', autoIncrement: true });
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
