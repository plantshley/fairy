// Keeps the customs form's pictures in IndexedDB so they survive a refresh.
// localStorage only holds text and is too small for photos.
const STORE = 'images';
const OPEN_TIMEOUT_MS = 3000;

let database = null;
let queue = Promise.resolve();

const open = () =>
  new Promise((resolve, reject) => {
    // Some private browsing modes never answer.
    const timer = setTimeout(() => reject(new Error('IndexedDB timed out')), OPEN_TIMEOUT_MS);
    const request = indexedDB.open('fairy-customs', 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE);
    request.onerror = () => {
      clearTimeout(timer);
      reject(request.error);
    };
    request.onsuccess = () => {
      clearTimeout(timer);
      request.result.onclose = () => {
        database = null;
      };
      resolve(request.result);
    };
  });

// One at a time, so a quick add then remove is stored in that order.
const run = (mode, work) => {
  const result = queue.then(async () => {
    database ??= await open();
    return new Promise((resolve, reject) => {
      const transaction = database.transaction(STORE, mode);
      const request = work(transaction.objectStore(STORE));
      transaction.oncomplete = () => resolve(request.result);
      transaction.onerror = transaction.onabort = () => reject(transaction.error);
    });
  });
  queue = result.catch(() => {
    database = null;
  });
  return result;
};

export const readImages = (key) => run('readonly', (store) => store.get(key));

/** Resolves to whether it was stored. A null value removes the entry. */
export const writeImages = (key, value) =>
  run('readwrite', (store) => (value ? store.put(value, key) : store.delete(key))).then(() => true, () => false);
