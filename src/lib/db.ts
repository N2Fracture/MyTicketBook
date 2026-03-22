
'use client';

import { openDB, DBSchema, IDBPDatabase } from 'idb';
import type { Certificate } from './types';
import { initialTickets } from './data';

const DB_NAME = 'certificate-vault-db';
const CERT_STORE = 'certificates';
const DB_VERSION = 10; 

interface CertificateDB extends DBSchema {
  [CERT_STORE]: {
    key: string;
    value: Certificate;
    indexes: { 'by-title': string; 'by-expiryDate': string };
  };
}

async function getDb(): Promise<IDBPDatabase<CertificateDB>> {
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

export async function initializeDb() {
    try {
        const db = await getDb();
        const count = await db.count(CERT_STORE);
        if (count === 0) {
            const tx = db.transaction(CERT_STORE, 'readwrite');
            await Promise.all(initialTickets.map(cert => tx.store.put(cert)));
            await tx.done;
        }
    } catch (e) {
        console.error('Database initialization failed', e);
    }
}

export async function getAllTickets(): Promise<Certificate[]> {
    const db = await getDb();
    return await db.getAll(CERT_STORE);
}

export async function getTicket(id: string): Promise<Certificate | undefined> {
    const db = await getDb();
    return await db.get(CERT_STORE, id);
}

export async function addTicket(cert: Certificate): Promise<string> {
    const db = await getDb();
    await db.put(CERT_STORE, cert);
    return cert.id;
}

export async function updateTicket(cert: Certificate): Promise<void> {
    const db = await getDb();
    await db.put(CERT_STORE, cert);
}

export async function deleteTicket(id: string): Promise<void> {
    const db = await getDb();
    await db.delete(CERT_STORE, id);
}

export async function exportBackup(): Promise<string> {
    const certs = await getAllTickets();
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
