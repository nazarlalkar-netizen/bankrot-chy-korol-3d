const DB_NAME = 'bankrot_korol_memes_v1';
const STORE_NAME = 'memes';
export const MAX_MEME_FILE_BYTES = 1.5 * 1024 * 1024; // 1.5 MB

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, 1);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'slot' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function loadAllCustomMemes() {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const map = {};
        for (const item of req.result || []) {
          if (item?.slot && item?.dataUrl) {
            map[item.slot] = item;
          }
        }
        resolve(map);
      };
      req.onerror = () => resolve({});
    });
  } catch {
    return {};
  }
}

export async function saveCustomMeme(slot, { name, dataUrl, size }) {
  const entry = {
    slot: Number(slot),
    name: String(name || `slot-${slot}.mp3`).slice(0, 64),
    dataUrl,
    size: Number(size || dataUrl.length),
    updatedAt: Date.now(),
  };
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).put(entry);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // Ignore IDB failure in restricted contexts; memory cache still works
  }
  return entry;
}

export async function deleteCustomMeme(slot) {
  try {
    const db = await openDb();
    await new Promise((resolve) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      tx.objectStore(STORE_NAME).delete(Number(slot));
      tx.oncomplete = resolve;
      tx.onerror = resolve;
    });
  } catch {
    // ignore
  }
}

export function fileToDataUrl(file) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('Файл не обрано'));
      return;
    }
    if (file.size > MAX_MEME_FILE_BYTES) {
      reject(new Error('Максимальний розмір файлу — 1.5 МБ'));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Не вдалося прочитати файл'));
    reader.readAsDataURL(file);
  });
}
