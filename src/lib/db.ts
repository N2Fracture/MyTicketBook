'use client';

import { openDB, DBSchema, IDBPDatabase } from 'idb';
import type { Certificate } from './types';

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
 */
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

/**
 * Exports all certificates to a JSON backup string.
 */
export async function exportBackup(): Promise<string> {
    const certs = await getAllCertificates();
    const data = {
        version: '1.0.0',
        exportedAt: new Date().toISOString(),
        certificates: certs,
    };
    return JSON.stringify(data);
}

/**
 * Imports certificates from a backup.
 * 
 * Logic: 
 * 1. Only adds certificates that don't already exist (by ID).
 * 2. Does not delete any locally existing certificates.
 * 3. Prevents duplicates while preserving newly added local data.
 */
export async function importBackup(jsonString: string): Promise<{ imported: number; skipped: number; errors: number }> {
    try {
        const data = JSON.parse(jsonString);
        // Handle various terminology iterations in backup files
        const certsToImport = data.certificates || data.tickets || []; 
        
        if (!certsToImport || !Array.isArray(certsToImport)) {
            throw new Error('Invalid backup file format.');
        }

        const db = await getDb();
        const tx = db.transaction(CERT_STORE, 'readwrite');
        let imported = 0;
        let skipped = 0;
        let errors = 0;

        for (const cert of certsToImport) {
            try {
                if (!cert.id) {
                    errors++;
                    continue;
                }

                // Check if certificate already exists locally to prevent duplicates
                const existing = await tx.store.get(cert.id);
                if (!existing) {
                    await tx.store.add(cert);
                    imported++;
                } else {
                    skipped++;
                }
            } catch (e) {
                errors++;
            }
        }

        await tx.done;
        return { imported, skipped, errors };
    } catch (e) {
        throw e;
    }
}
