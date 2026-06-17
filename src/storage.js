// window.storage 폴리필
// - 일보 데이터(작은 텍스트) → localStorage
// - 사진(base64, 용량 큼)      → IndexedDB
// App.jsx 는 기존 window.storage.{get,set,delete} 그대로 사용한다.

const DB_NAME = "site-diary-db";
const STORE = "kv";
let dbPromise;

function getDB() {
  if (!dbPromise) {
    dbPromise = new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => req.result.createObjectStore(STORE);
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }
  return dbPromise;
}

function idb(mode, fn) {
  return getDB().then(
    (db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE, mode);
        const store = tx.objectStore(STORE);
        const req = fn(store);
        req.onsuccess = () => resolve(req.result);
        req.onerror = () => reject(req.error);
      })
  );
}

const isPhoto = (k) => typeof k === "string" && k.startsWith("site-diary:photos:");

const storage = {
  async get(key) {
    if (isPhoto(key)) {
      const v = await idb("readonly", (s) => s.get(key));
      return v == null ? null : { key, value: v };
    }
    const v = localStorage.getItem(key);
    return v == null ? null : { key, value: v };
  },
  async set(key, value) {
    if (isPhoto(key)) await idb("readwrite", (s) => s.put(value, key));
    else localStorage.setItem(key, value);
    return { key, value };
  },
  async delete(key) {
    if (isPhoto(key)) await idb("readwrite", (s) => s.delete(key));
    else localStorage.removeItem(key);
    return { key, deleted: true };
  },
};

if (typeof window !== "undefined") window.storage = storage;

export default storage;
