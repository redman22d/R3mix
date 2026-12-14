/**
 * Browser IndexedDB Persistent Cache Engine (L1 Cache)
 * Stores SearchApiResponse, GallerySearchResponse, GalleryDetailResponse, and active session snapshots
 * for instant <30ms hydration on startup and zero-network repeat queries.
 */

const DB_NAME = 'r4_pp_search_cache_db';
const DB_VERSION = 1;
const STORE_RESPONSES = 'api_responses';
const STORE_SNAPSHOTS = 'session_snapshots';

interface IdbCachedItem<T = any> {
  key: string;
  timestamp: number;
  sizeBytes: number;
  payload: T;
}

let dbPromise: Promise<IDBDatabase | null> | null = null;

function openCacheDb(): Promise<IDBDatabase | null> {
  if (typeof window === 'undefined' || !('indexedDB' in window)) {
    return Promise.resolve(null);
  }
  if (dbPromise) return dbPromise;

  dbPromise = new Promise((resolve) => {
    try {
      const req = window.indexedDB.open(DB_NAME, DB_VERSION);

      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains(STORE_RESPONSES)) {
          const store = db.createObjectStore(STORE_RESPONSES, { keyPath: 'key' });
          store.createIndex('timestamp', 'timestamp', { unique: false });
        }
        if (!db.objectStoreNames.contains(STORE_SNAPSHOTS)) {
          db.createObjectStore(STORE_SNAPSHOTS, { keyPath: 'key' });
        }
      };

      req.onsuccess = () => resolve(req.result);
      req.onerror = () => {
        console.warn('IndexedDB cache open error:', req.error);
        resolve(null);
      };
    } catch {
      resolve(null);
    }
  });

  return dbPromise;
}

/**
 * Retrieve a cached API response from IndexedDB if within ttlSeconds (0 = never expire)
 */
export async function getIdbCachedResponse<T = any>(
  key: string,
  ttlSeconds: number = 86400
): Promise<T | null> {
  try {
    const db = await openCacheDb();
    if (!db) return null;

    return await new Promise<T | null>((resolve) => {
      const tx = db.transaction(STORE_RESPONSES, 'readonly');
      const store = tx.objectStore(STORE_RESPONSES);
      const req = store.get(key);

      req.onsuccess = () => {
        const record = req.result as IdbCachedItem<T> | undefined;
        if (!record || !record.payload) {
          resolve(null);
          return;
        }
        if (ttlSeconds > 0 && Date.now() - record.timestamp > ttlSeconds * 1000) {
          resolve(null);
          return;
        }
        resolve(record.payload);
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

/**
 * Store an API response in IndexedDB
 */
export async function setIdbCachedResponse<T = any>(key: string, payload: T): Promise<void> {
  try {
    const db = await openCacheDb();
    if (!db) return;

    const serializedLen = JSON.stringify(payload).length;
    const item: IdbCachedItem<T> = {
      key,
      timestamp: Date.now(),
      sizeBytes: serializedLen,
      payload,
    };

    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_RESPONSES, 'readwrite');
      const store = tx.objectStore(STORE_RESPONSES);
      store.put(item);
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {
    // ignore storage quota errors
  }
}

/**
 * Save last active workspace snapshot for instant startup hydration
 */
export async function saveIdbSessionSnapshot(key: string, data: any): Promise<void> {
  try {
    const db = await openCacheDb();
    if (!db) return;

    await new Promise<void>((resolve) => {
      const tx = db.transaction(STORE_SNAPSHOTS, 'readwrite');
      const store = tx.objectStore(STORE_SNAPSHOTS);
      store.put({
        key,
        timestamp: Date.now(),
        payload: data,
      });
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {}
}

/**
 * Load last active workspace snapshot on startup
 */
export async function loadIdbSessionSnapshot<T = any>(key: string): Promise<T | null> {
  try {
    const db = await openCacheDb();
    if (!db) return null;

    return await new Promise<T | null>((resolve) => {
      const tx = db.transaction(STORE_SNAPSHOTS, 'readonly');
      const store = tx.objectStore(STORE_SNAPSHOTS);
      const req = store.get(key);
      req.onsuccess = () => {
        const res = req.result;
        resolve(res ? (res.payload as T) : null);
      };
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

/**
 * Get IndexedDB cache statistics (count & total approximate bytes)
 */
export async function getIdbCacheStats(): Promise<{ entries: number; sizeBytes: number }> {
  try {
    const db = await openCacheDb();
    if (!db) return { entries: 0, sizeBytes: 0 };

    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_RESPONSES, 'readonly');
      const store = tx.objectStore(STORE_RESPONSES);
      const req = store.getAll();

      req.onsuccess = () => {
        const items = (req.result || []) as IdbCachedItem[];
        const sizeBytes = items.reduce((acc, item) => acc + (item.sizeBytes || 0), 0);
        resolve({ entries: items.length, sizeBytes });
      };
      req.onerror = () => resolve({ entries: 0, sizeBytes: 0 });
    });
  } catch {
    return { entries: 0, sizeBytes: 0 };
  }
}

/**
 * Clear all IndexedDB cached responses and snapshots
 */
export async function clearIdbCache(): Promise<void> {
  try {
    const db = await openCacheDb();
    if (!db) return;

    await new Promise<void>((resolve) => {
      const tx = db.transaction([STORE_RESPONSES, STORE_SNAPSHOTS], 'readwrite');
      tx.objectStore(STORE_RESPONSES).clear();
      tx.objectStore(STORE_SNAPSHOTS).clear();
      tx.oncomplete = () => resolve();
      tx.onerror = () => resolve();
    });
  } catch {}
}

export interface BrowserLocalStorageStats {
  localStorageKeys: number;
  localStorageBytes: number;
  sessionStorageKeys: number;
  sessionStorageBytes: number;
  totalKeys: number;
  totalBytes: number;
}

/**
 * Computes the count and approximate UTF-16 byte size of all available localStorage and sessionStorage keys.
 */
export function getBrowserLocalStorageStats(): BrowserLocalStorageStats {
  let localStorageKeys = 0;
  let localStorageBytes = 0;
  let sessionStorageKeys = 0;
  let sessionStorageBytes = 0;

  if (typeof window !== 'undefined') {
    try {
      localStorageKeys = window.localStorage.length;
      for (let i = 0; i < localStorageKeys; i++) {
        const key = window.localStorage.key(i);
        if (key) {
          const val = window.localStorage.getItem(key) || '';
          localStorageBytes += (key.length + val.length) * 2;
        }
      }
    } catch {}

    try {
      sessionStorageKeys = window.sessionStorage.length;
      for (let i = 0; i < sessionStorageKeys; i++) {
        const key = window.sessionStorage.key(i);
        if (key) {
          const val = window.sessionStorage.getItem(key) || '';
          sessionStorageBytes += (key.length + val.length) * 2;
        }
      }
    } catch {}
  }

  return {
    localStorageKeys,
    localStorageBytes,
    sessionStorageKeys,
    sessionStorageBytes,
    totalKeys: localStorageKeys + sessionStorageKeys,
    totalBytes: localStorageBytes + sessionStorageBytes,
  };
}

/**
 * Purges both the browser's IndexedDB cache and all available localStorage / sessionStorage keys
 * (preserving only active Firebase auth session keys so the user isn't unexpectedly signed out).
 */
export async function purgeBrowserIdbAndLocalStorage(): Promise<{
  purgedIdbEntries: number;
  purgedStorageKeys: number;
  freedBytes: number;
}> {
  const [idbBefore, storageBefore] = await Promise.all([
    getIdbCacheStats(),
    Promise.resolve(getBrowserLocalStorageStats()),
  ]);

  await clearIdbCache();

  let purgedStorageKeys = 0;

  if (typeof window !== 'undefined') {
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i++) {
        const k = window.localStorage.key(i);
        // Preserve Firebase auth tokens if present, purge all app cache/settings/state keys
        if (k && !k.startsWith('firebase:authUser:')) {
          keysToRemove.push(k);
        }
      }
      for (const k of keysToRemove) {
        window.localStorage.removeItem(k);
        purgedStorageKeys++;
      }
    } catch {}

    try {
      const sessionCount = window.sessionStorage.length;
      window.sessionStorage.clear();
      purgedStorageKeys += sessionCount;
    } catch {}
  }

  return {
    purgedIdbEntries: idbBefore.entries,
    purgedStorageKeys,
    freedBytes: idbBefore.sizeBytes + storageBefore.totalBytes,
  };
}

