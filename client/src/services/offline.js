import { openDB } from 'idb';

const DB_NAME = 'trustpay-offline';
const DB_VERSION = 1;

const STORES = {
  PENDING_TRANSACTIONS: 'pending-transactions',
  CACHED_DATA: 'cached-data',
  OFFLINE_QUEUE: 'offline-queue',
};

async function getDB() {
  return openDB(DB_NAME, DB_VERSION, {
    upgrade(db) {
      if (!db.objectStoreNames.contains(STORES.PENDING_TRANSACTIONS)) {
        db.createObjectStore(STORES.PENDING_TRANSACTIONS, {
          keyPath: 'id',
          autoIncrement: true,
        });
      }
      if (!db.objectStoreNames.contains(STORES.CACHED_DATA)) {
        db.createObjectStore(STORES.CACHED_DATA, { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains(STORES.OFFLINE_QUEUE)) {
        const store = db.createObjectStore(STORES.OFFLINE_QUEUE, {
          keyPath: 'id',
          autoIncrement: true,
        });
        store.createIndex('status', 'status');
        store.createIndex('timestamp', 'timestamp');
      }
    },
  });
}

export async function savePendingTransaction(transaction) {
  const db = await getDB();
  const tx = db.transaction(STORES.PENDING_TRANSACTIONS, 'readwrite');
  const id = await tx.store.add({
    ...transaction,
    status: 'pending',
    createdAt: new Date().toISOString(),
  });
  await tx.done;
  return id;
}

export async function getPendingTransactions() {
  const db = await getDB();
  return db.getAll(STORES.PENDING_TRANSACTIONS);
}

export async function clearSyncedTransactions(ids) {
  const db = await getDB();
  const tx = db.transaction(STORES.PENDING_TRANSACTIONS, 'readwrite');
  if (Array.isArray(ids) && ids.length > 0) {
    for (const id of ids) {
      await tx.store.delete(id);
    }
  } else {
    await tx.store.clear();
  }
  await tx.done;
}

/**
 * Process all pending offline transactions from IndexedDB and remove each synced item.
 * @param {(txn: object) => Promise<void>} syncFn
 * @returns {Promise<{ synced: number, failed: number, results: Array }>}
 */
export async function processOfflineQueue(syncFn) {
  const pending = await getPendingTransactions();
  let synced = 0;
  let failed = 0;
  const results = [];

  for (const item of pending) {
    try {
      await syncFn(item);
      await clearSyncedTransactions([item.id]);
      synced += 1;
      results.push({ id: item.id, success: true });
    } catch (error) {
      failed += 1;
      results.push({ id: item.id, success: false, error: error.message });
    }
  }

  if (synced > 0) {
    window.dispatchEvent(new Event('trustpay-synced'));
  }

  return { synced, failed, results };
}

export async function cacheData(key, data, ttl = 5 * 60 * 1000) {
  const db = await getDB();
  const tx = db.transaction(STORES.CACHED_DATA, 'readwrite');
  await tx.store.put({
    key,
    data,
    expiresAt: Date.now() + ttl,
  });
  await tx.done;
}

export async function getCachedData(key) {
  const db = await getDB();
  const entry = await db.get(STORES.CACHED_DATA, key);
  if (!entry) return null;
  if (entry.expiresAt && Date.now() > entry.expiresAt) {
    return null;
  }
  return entry.data;
}
