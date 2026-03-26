'use client';

/**
 * @fileOverview IndexedDB management for offline-first persistence.
 * Uses the 'idb' library for a promise-based interface to IndexedDB.
 */

import { openDB, DBSchema, IDBPDatabase } from 'idb';
import type { Certificate } from './types';

const DB_NAME = 'ticket-book-db';
const CERT_STORE = 'certificates';
const DB_VERSION = 1; 

interface CertificateDB extends DBSchema {
  [CERT_STORE]: {
    key: string;
    value: Certificate;
    indexes: { 'by-title': string; 'by-expiryDate': string };
  };
}

async function getDb(): Promise<IDBPDatabase<CertificateDB>> {
  if (typeof window === 'undefined') {
    throw new Error('IndexedDB is only available in the browser.');
  }
  return openDB<CertificateDB>(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(CERT_STORE)) {
        const store = db.createObjectStore(CERT_STORE, { keyPath: 'id' });
        store.createIndex('by-title', 'title');
        store.createIndex('by-expiryDate', 'expiryDate');
      }
    },
  });
}

export async function initializeDb() {
    if (typeof window === 'undefined') return;
    try {
        await getDb();
    } catch (e) {
        console.error('Database initialization failed', e);
    }
}

export async function getAllCertificates(): Promise<Certificate[]> {
    const db = await getDb();
    return await db.getAll(CERT_STORE);
}

export async function getCertificate(id: string): Promise<Certificate | undefined> {
    const db = await getDb();
    return await db.get(CERT_STORE, id);
}

export async function addCertificate(cert: Certificate): Promise<string> {
    const db = await getDb();
    await db.put(CERT_STORE, cert);
    return cert.id;
}

export async function updateCertificate(cert: Certificate): Promise<void> {
    const db = await getDb();
    await db.put(CERT_STORE, cert);
}

export async function deleteCertificate(id: string): Promise<void> {
    const db = await getDb();
    await db.delete(CERT_STORE, id);
}

export async function exportBackup(): Promise<string> {
    const certs = await getAllCertificates();
    const data = {
        version: '1.1.0',
        exportedAt: new Date().toISOString(),
        certificates: certs,
    };
    return JSON.stringify(data);
}

export async function importBackup(jsonString: string): Promise<{ imported: number; skipped: number; errors: number }> {
    const data = JSON.parse(jsonString);
    const certsToImport = data.certificates || []; 
    const db = await getDb();
    const tx = db.transaction(CERT_STORE, 'readwrite');
    let imported = 0, skipped = 0, errors = 0;

    for (const cert of certsToImport) {
        try {
            if (!cert.id) { errors++; continue; }
            const existing = await tx.store.get(cert.id);
            if (!existing) {
                await tx.store.add(cert);
                imported++;
            } else {
                skipped++;
            }
        } catch (e) { errors++; }
    }
    await tx.done;
    return { imported, skipped, errors };
}
