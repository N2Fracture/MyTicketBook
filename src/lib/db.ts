'use client';

import { openDB, DBSchema, IDBPDatabase } from 'idb';
import type { Certificate } from './types';
import { initialTickets } from './data';

const DB_NAME = 'certificate-vault-db';
const CERT_STORE = 'certificates';
const DB_VERSION = 11; 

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
    upgrade(db, oldVersion, newVersion, transaction) {
      if (!db.objectStoreNames.contains(CERT_STORE)) {
        const store = db.createObjectStore(CERT_STORE, { keyPath: 'id' });
        store.createIndex('by-title', 'title');
        store.createIndex('by-expiryDate', 'expiryDate');
      }
    },
  });
}

/**
 * Initializes the IndexedDB database.
 * If the database is empty, it attempts to seed it with initialTickets (currently empty).
 */
export async function initializeDb() {
    if (typeof window === 'undefined') return;
    try {
        const db = await getDb();
        const count = await db.count(CERT_STORE);
        // Only seed if the store is completely empty and there are tickets to seed
        if (count === 0 && initialTickets.length > 0) {
            const tx = db.transaction(CERT_STORE, 'readwrite');
            await Promise.all(initialTickets.map(cert => tx.store.put(cert)));
            await tx.done;
        }
    } catch (e) {
        console.error('Database initialization failed', e);
    }
}

export async function getAllCertificates(): Promise<Certificate[]> {
    const db = await getDb();
    return await db.getAll(CERT_STORE);
}

// Aliases for terminology flexibility
export const getAllTickets = getAllCertificates;

export async function getCertificate(id: string): Promise<Certificate | undefined> {
    const db = await getDb();
    return await db.get(CERT_STORE, id);
}
export const getTicket = getCertificate;

export async function addCertificate(cert: Certificate): Promise<string> {
    const db = await getDb();
    await db.put(CERT_STORE, cert);
    return cert.id;
}
export const addTicket = addCertificate;

export async function updateCertificate(cert: Certificate): Promise<void> {
    const db = await getDb();
    await db.put(CERT_STORE, cert);
}
export const updateTicket = updateCertificate;

export async function deleteCertificate(id: string): Promise<void> {
    const db = await getDb();
    await db.delete(CERT_STORE, id);
}
export const deleteTicket = deleteCertificate;

export async function exportBackup(): Promise<string> {
    const certs = await getAllCertificates();
    const data = {
        version: '4.0.0',
        exportedAt: new Date().toISOString(),
        certificates: certs,
    };
    return JSON.stringify(data);
}

export async function importBackup(jsonString: string): Promise<{ imported: number; errors: number }> {
    try {
        const data = JSON.parse(jsonString);
        const certsToImport = data.certificates || data.tickets; 
        
        if (!certsToImport || !Array.isArray(certsToImport)) {
            throw new Error('Invalid backup file format.');
        }

        const db = await getDb();
        const tx = db.transaction(CERT_STORE, 'readwrite');
        let imported = 0;
        let errors = 0;

        for (const cert of certsToImport) {
            try {
                await tx.store.put(cert);
                imported++;
            } catch (e) {
                errors++;
            }
        }

        await tx.done;
        return { imported, errors };
    } catch (e) {
        throw e;
    }
}
