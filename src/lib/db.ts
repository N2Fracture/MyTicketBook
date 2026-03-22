'use client';

import { openDB, DBSchema, IDBPDatabase } from 'idb';
import type { Ticket } from './types';
import { initialTickets } from './data';

const DB_NAME = 'ticket-vault-db';
const TICKETS_STORE = 'tickets';
const DB_VERSION = 8; // Incremented for "Tickets" terminology change

interface TicketDB extends DBSchema {
  [TICKETS_STORE]: {
    key: string;
    value: Ticket;
    indexes: { 'by-title': string; 'by-expiryDate': string };
  };
}

async function getDb(): Promise<IDBPDatabase<TicketDB>> {
  const db = await openDB<TicketDB>(DB_NAME, DB_VERSION, {
    upgrade(db, oldVersion, newVersion, transaction) {
      if (oldVersion < 8) {
        // Create new store for "Tickets" terminology
        if (!db.objectStoreNames.contains(TICKETS_STORE)) {
            const store = db.createObjectStore(TICKETS_STORE, { keyPath: 'id' });
            store.createIndex('by-title', 'title');
            store.createIndex('by-expiryDate', 'expiryDate');
        }
      }
    },
  });
  return db;
}

export async function initializeDb() {
    const db = await getDb();
    const count = await db.count(TICKETS_STORE);
    if (count === 0) {
        console.log('Initializing database with initial tickets...');
        const tx = db.transaction(TICKETS_STORE, 'readwrite');
        await Promise.all(initialTickets.map(ticket => tx.store.add(ticket)));
        await tx.done;
    }
}

export async function getAllTickets(): Promise<Ticket[]> {
    const db = await getDb();
    return await db.getAll(TICKETS_STORE);
}

export async function getTicket(id: string): Promise<Ticket | undefined> {
    const db = await getDb();
    return await db.get(TICKETS_STORE, id);
}

export async function addTicket(ticket: Ticket): Promise<string> {
    const db = await getDb();
    await db.add(TICKETS_STORE, ticket);
    return ticket.id;
}

export async function updateTicket(ticket: Ticket): Promise<void> {
    const db = await getDb();
    await db.put(TICKETS_STORE, ticket);
}

export async function deleteTicket(id: string): Promise<void> {
    const db = await getDb();
    await db.delete(TICKETS_STORE, id);
}

export async function exportBackup(): Promise<string> {
    const tickets = await getAllTickets();
    const data = {
        version: '3.1.0',
        exportedAt: new Date().toISOString(),
        tickets: tickets,
    };
    return JSON.stringify(data);
}

export async function importBackup(jsonString: string): Promise<{ imported: number; errors: number }> {
    try {
        const data = JSON.parse(jsonString);
        const ticketsToImport = data.tickets || data.certificates; // Backwards compatibility
        
        if (!ticketsToImport || !Array.isArray(ticketsToImport)) {
            throw new Error('Invalid backup file format.');
        }

        const db = await getDb();
        const tx = db.transaction(TICKETS_STORE, 'readwrite');
        let imported = 0;
        let errors = 0;

        for (const ticket of ticketsToImport) {
            try {
                await tx.store.put(ticket);
                imported++;
            } catch (e) {
                console.error('Failed to import ticket', ticket.id, e);
                errors++;
            }
        }

        await tx.done;
        return { imported, errors };
    } catch (e) {
        console.error('Import failed', e);
        throw e;
    }
}
