/**
 * IndexedDB offline-first store for patient profile, game pack, and queued sessions.
 */
const DB_NAME = 'aitacare_ner_offline_db';
const DB_VERSION = 1;

function openDB() {
  return new Promise((resolve, reject) => {
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains('kv_cache')) {
        db.createObjectStore('kv_cache', { keyPath: 'key' });
      }
      if (!db.objectStoreNames.contains('pending_sessions')) {
        db.createObjectStore('pending_sessions', { keyPath: 'client_session_id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function setCachedData(key, value) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('kv_cache', 'readwrite');
    tx.objectStore('kv_cache').put({ key, value, updatedAt: Date.now() });
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

export async function getCachedData(key) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('kv_cache', 'readonly');
    const req = tx.objectStore('kv_cache').get(key);
    req.onsuccess = () => resolve(req.result ? req.result.value : null);
    req.onerror = () => reject(req.error);
  });
}

export async function queueOfflineSession(sessionPayload) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('pending_sessions', 'readwrite');
    tx.objectStore('pending_sessions').put(sessionPayload);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}

export async function getPendingSessions() {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('pending_sessions', 'readonly');
    const req = tx.objectStore('pending_sessions').getAll();
    req.onsuccess = () => resolve(req.result || []);
    req.onerror = () => reject(req.error);
  });
}

export async function removePendingSession(clientSessionId) {
  const db = await openDB();
  return new Promise((resolve, reject) => {
    const tx = db.transaction('pending_sessions', 'readwrite');
    tx.objectStore('pending_sessions').delete(clientSessionId);
    tx.oncomplete = () => resolve(true);
    tx.onerror = () => reject(tx.error);
  });
}
