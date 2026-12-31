import { openDB, IDBPDatabase } from 'idb';
import { v4 as uuidv4 } from 'uuid';
import {
  bucketOperationalCount,
  recordOperationalEvent,
} from '../telemetry/operationalTelemetry';
import { ownsQueuedItem, queueOwner, sameQueueRevision, sameSetIdentity } from './queueIdentity';

export interface QueueItem {
  id: string;
  type: string;
  payload: any;
  timestamp: number;
  retryCount: number;
  lastError?: string;
  /** Optional for existing IndexedDB rows; each new payload gets a fresh revision. */
  revision?: string;
}

export interface DeadLetterItem extends QueueItem {
  failedAt: number;
  reason: string;
}

export interface OfflineQueueSnapshot {
  queue: QueueItem[];
  deadLetters: DeadLetterItem[];
}

const DB_NAME = 'coach_offline_db';
const STORE_NAME = 'sync_queue';
const DEAD_LETTER_STORE_NAME = 'sync_dead_letter_queue';
const DB_VERSION = 2;
type QueueListener = () => void;

const classifySyncFailure = (reason: string): string => {
  const normalized = reason.toLowerCase();
  if (normalized.includes('23503') || normalized.includes('foreign key')) return 'foreign_key';
  if (normalized.includes('retry limit')) return 'retry_limit';
  if (normalized.includes('critical')) return 'critical';
  return 'sync_failure';
};

class OfflineQueue {
  private db: Promise<IDBPDatabase> | null = null;
  private listeners = new Set<QueueListener>();

  /** Retry opening storage after a transient failure; do not create an unobserved rejected promise. */
  private getDB(): Promise<IDBPDatabase> {
    if (!this.db) {
      this.db = openDB(DB_NAME, DB_VERSION, {
        upgrade(db) {
          if (!db.objectStoreNames.contains(STORE_NAME)) db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          if (!db.objectStoreNames.contains(DEAD_LETTER_STORE_NAME)) db.createObjectStore(DEAD_LETTER_STORE_NAME, { keyPath: 'id' });
        },
      }).catch(error => { this.db = null; throw error; });
    }
    return this.db;
  }

  subscribe(listener: QueueListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private emitChange(): void {
    for (const listener of this.listeners) {
      try { listener(); } catch { /* persistence must not fail due to a UI subscriber */ }
    }
  }

  async addToQueue(type: string, payload: any): Promise<string> {
    const id = payload?.client_id || uuidv4();
    const item: QueueItem = { id, type, payload, timestamp: Date.now(), retryCount: 0, revision: uuidv4() };
    if (!queueOwner(item)) throw new Error('Não há uma conta válida para guardar esta série offline.');
    const db = await this.getDB();
    const tx = db.transaction([STORE_NAME, DEAD_LETTER_STORE_NAME], 'readwrite');
    const queue = tx.objectStore(STORE_NAME), dead = tx.objectStore(DEAD_LETTER_STORE_NAME);
    const [existing, failed] = await Promise.all([queue.get(id), dead.get(id)]);
    if ((existing && !sameSetIdentity(existing, item)) || (failed && !sameSetIdentity(failed, item))) {
      await tx.done;
      throw new Error('Identidade offline em conflito; o registro anterior foi preservado.');
    }
    const prior = existing || failed;
    if (prior) item.payload = { ...prior.payload, ...Object.fromEntries(Object.entries(payload).filter(([, value]) => value !== undefined)) };
    await queue.put(item);
    // A new revision of this exact series supersedes its previous failed revision.
    if (failed) await dead.delete(id);
    await tx.done;
    recordOperationalEvent('sync_queue_added', { source: 'offline-queue' });
    this.emitChange();
    return id;
  }

  async getQueue(owner: string | null): Promise<QueueItem[]> {
    if (!owner) return [];
    const db = await this.getDB();
    return (await db.getAll(STORE_NAME)).filter(item => ownsQueuedItem(item, owner));
  }

  async getSnapshot(owner: string | null): Promise<OfflineQueueSnapshot> {
    if (!owner) return { queue: [], deadLetters: [] };
    const db = await this.getDB();
    const tx = db.transaction([STORE_NAME, DEAD_LETTER_STORE_NAME], 'readonly');
    const [queue, deadLetters] = await Promise.all([
      tx.objectStore(STORE_NAME).getAll() as Promise<QueueItem[]>,
      tx.objectStore(DEAD_LETTER_STORE_NAME).getAll() as Promise<DeadLetterItem[]>,
    ]);
    await tx.done;
    return { queue: queue.filter(item => ownsQueuedItem(item, owner)), deadLetters: deadLetters.filter(item => ownsQueuedItem(item, owner)) };
  }

  /** Compare-and-delete in one IndexedDB write transaction. Never acknowledge a newer payload. */
  async removeFromQueue(expected: QueueItem): Promise<boolean> {
    const db = await this.getDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const current = await tx.store.get(expected.id);
    const matches = sameQueueRevision(current, expected);
    if (matches) await tx.store.delete(expected.id);
    await tx.done;
    if (matches) this.emitChange();
    return matches;
  }

  async clearByHistoryId(historyId: string, owner: string): Promise<void> {
    if (!owner || !historyId) throw new Error('Identidade da sessão offline ausente.');
    const db = await this.getDB();
    const tx = db.transaction([STORE_NAME, DEAD_LETTER_STORE_NAME], 'readwrite');
    for (const storeName of [STORE_NAME, DEAD_LETTER_STORE_NAME]) {
      const store = tx.objectStore(storeName);
      const items = await store.getAll();
      for (const item of items) {
        if (ownsQueuedItem(item, owner) && item.payload?.history_id === historyId) await store.delete(item.id);
      }
    }
    await tx.done;
    this.emitChange();
  }

  /** A failed in-flight request may update retry metadata only if its original revision still exists. */
  async updateItem(expected: QueueItem, retry: QueueItem): Promise<boolean> {
    if (!sameSetIdentity(expected, retry) || expected.id !== retry.id) return false;
    const db = await this.getDB();
    const tx = db.transaction(STORE_NAME, 'readwrite');
    const matches = sameQueueRevision(await tx.store.get(expected.id), expected);
    if (matches) await tx.store.put({ ...retry, revision: expected.revision || uuidv4() });
    await tx.done;
    if (matches) this.emitChange();
    return matches;
  }

  async moveToDeadLetter(expected: QueueItem, item: QueueItem, reason: string): Promise<boolean> {
    if (!sameSetIdentity(expected, item) || expected.id !== item.id) return false;
    const db = await this.getDB();
    const tx = db.transaction([STORE_NAME, DEAD_LETTER_STORE_NAME], 'readwrite');
    const queue = tx.objectStore(STORE_NAME), dead = tx.objectStore(DEAD_LETTER_STORE_NAME);
    const [current, existing] = await Promise.all([queue.get(expected.id), dead.get(expected.id)]);
    const matches = sameQueueRevision(current, expected) && (!existing || sameSetIdentity(existing, expected));
    if (matches) {
      await dead.put({ ...item, revision: expected.revision || uuidv4(), failedAt: Date.now(), reason, lastError: reason } satisfies DeadLetterItem);
      await queue.delete(expected.id);
    }
    await tx.done;
    if (matches) {
      recordOperationalEvent('sync_dead_lettered', { source: 'offline-queue', errorKind: classifySyncFailure(reason) });
      this.emitChange();
    }
    return matches;
  }

  async getDeadLetters(owner: string | null): Promise<DeadLetterItem[]> {
    if (!owner) return [];
    const db = await this.getDB();
    return (await db.getAll(DEAD_LETTER_STORE_NAME)).filter(item => ownsQueuedItem(item, owner));
  }

  async retryDeadLetter(id: string, owner: string | null): Promise<boolean> {
    if (!owner) return false;
    const db = await this.getDB();
    const tx = db.transaction([STORE_NAME, DEAD_LETTER_STORE_NAME], 'readwrite');
    const dead = tx.objectStore(DEAD_LETTER_STORE_NAME), queue = tx.objectStore(STORE_NAME);
    const [item, existing] = await Promise.all([dead.get(id), queue.get(id)]);
    const allowed = Boolean(item && ownsQueuedItem(item, owner) && !existing);
    if (allowed) {
      await queue.put(this.retryRevision(item));
      await dead.delete(id);
    }
    await tx.done;
    if (allowed) {
      recordOperationalEvent('sync_dead_letter_restored', { source: 'offline-queue', countBucket: '1' });
      this.emitChange();
    }
    return allowed;
  }

  async retryAllDeadLetters(owner: string | null): Promise<number> {
    if (!owner) return 0;
    const db = await this.getDB();
    const tx = db.transaction([STORE_NAME, DEAD_LETTER_STORE_NAME], 'readwrite');
    const dead = tx.objectStore(DEAD_LETTER_STORE_NAME), queue = tx.objectStore(STORE_NAME);
    let restored = 0;
    for (const item of await dead.getAll() as DeadLetterItem[]) {
      // Never overwrite a newer or differently-owned queued revision when retrying an old failure.
      if (!ownsQueuedItem(item, owner) || await queue.get(item.id)) continue;
      await queue.put(this.retryRevision(item));
      await dead.delete(item.id);
      restored++;
    }
    await tx.done;
    if (restored) {
      recordOperationalEvent('sync_dead_letter_restored', { source: 'offline-queue', countBucket: bucketOperationalCount(restored) });
      this.emitChange();
    }
    return restored;
  }

  private retryRevision(item: DeadLetterItem): QueueItem {
    return { id: item.id, type: item.type, payload: item.payload, timestamp: Date.now(), retryCount: 0, revision: uuidv4() };
  }
}

export const offlineQueue = new OfflineQueue();
