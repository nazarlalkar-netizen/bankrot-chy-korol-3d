const DB_NAME = 'bankrot_korol_memes_v1';
const DB_VERSION = 2;
const STORE_MEMES = 'memes';
const STORE_LETTERS = 'letterMemes';
const STORE_MUSIC = 'musicTracks';

export const MAX_MEME_FILE_BYTES = 1.5 * 1024 * 1024; // 1.5 MB
export const MAX_LETTER_FILE_BYTES = 1.0 * 1024 * 1024; // 1.0 MB
export const MAX_MUSIC_FILE_BYTES = 5.0 * 1024 * 1024; // 5.0 MB

function openDb() {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const req = indexedDB.open(DB_NAME, DB_VERSION);
    req.onupgradeneeded = () => {
      const db = req.result;
      if (!db.objectStoreNames.contains(STORE_MEMES)) {
        db.createObjectStore(STORE_MEMES, { keyPath: 'slot' });
      }
      if (!db.objectStoreNames.contains(STORE_LETTERS)) {
        db.createObjectStore(STORE_LETTERS, { keyPath: 'letter' });
      }
      if (!db.objectStoreNames.contains(STORE_MUSIC)) {
        db.createObjectStore(STORE_MUSIC, { keyPath: 'id' });
      }
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

// ---------- 12 Soundboard Memes ----------
export async function loadAllCustomMemes() {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_MEMES, 'readonly');
      const req = tx.objectStore(STORE_MEMES).getAll();
      req.onsuccess = () => {
        const map = {};
        for (const item of req.result || []) {
          if (item?.slot && item?.dataUrl) map[item.slot] = item;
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
      const tx = db.transaction(STORE_MEMES, 'readwrite');
      tx.objectStore(STORE_MEMES).put(entry);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore IDB error
  }
  return entry;
}

export async function deleteCustomMeme(slot) {
  try {
    const db = await openDb();
    await new Promise((resolve) => {
      const tx = db.transaction(STORE_MEMES, 'readwrite');
      tx.objectStore(STORE_MEMES).delete(Number(slot));
      tx.oncomplete = resolve;
      tx.onerror = resolve;
    });
  } catch {
    // ignore
  }
}

// ---------- 33 Ukrainian Letter Memes ----------
export async function loadAllLetterMemes() {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_LETTERS, 'readonly');
      const req = tx.objectStore(STORE_LETTERS).getAll();
      req.onsuccess = () => {
        const map = {};
        for (const item of req.result || []) {
          if (item?.letter && item?.dataUrl) map[item.letter] = item;
        }
        resolve(map);
      };
      req.onerror = () => resolve({});
    });
  } catch {
    return {};
  }
}

export async function saveLetterMeme(letter, { name, dataUrl, size }) {
  const cleanLetter = String(letter || '').toUpperCase();
  const entry = {
    letter: cleanLetter,
    name: String(name || `letter-${cleanLetter}.mp3`).slice(0, 64),
    dataUrl,
    size: Number(size || dataUrl.length),
    updatedAt: Date.now(),
  };
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_LETTERS, 'readwrite');
      tx.objectStore(STORE_LETTERS).put(entry);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
  return entry;
}

export async function deleteLetterMeme(letter) {
  try {
    const db = await openDb();
    await new Promise((resolve) => {
      const tx = db.transaction(STORE_LETTERS, 'readwrite');
      tx.objectStore(STORE_LETTERS).delete(String(letter || '').toUpperCase());
      tx.oncomplete = resolve;
      tx.onerror = resolve;
    });
  } catch {
    // ignore
  }
}

// ---------- Custom Background Music Track ----------
export async function loadCustomMusic() {
  try {
    const db = await openDb();
    return await new Promise((resolve) => {
      const tx = db.transaction(STORE_MUSIC, 'readonly');
      const req = tx.objectStore(STORE_MUSIC).get('bg_custom');
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => resolve(null);
    });
  } catch {
    return null;
  }
}

export async function saveCustomMusic({ name, dataUrl, size }) {
  const entry = {
    id: 'bg_custom',
    name: String(name || 'custom-bg.mp3').slice(0, 64),
    dataUrl,
    size: Number(size || dataUrl.length),
    updatedAt: Date.now(),
  };
  try {
    const db = await openDb();
    await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_MUSIC, 'readwrite');
      tx.objectStore(STORE_MUSIC).put(entry);
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
  } catch {
    // ignore
  }
  return entry;
}

export async function deleteCustomMusic() {
  try {
    const db = await openDb();
    await new Promise((resolve) => {
      const tx = db.transaction(STORE_MUSIC, 'readwrite');
      tx.objectStore(STORE_MUSIC).delete('bg_custom');
      tx.oncomplete = resolve;
      tx.onerror = resolve;
    });
  } catch {
    // ignore
  }
}

export function fileToDataUrl(file, maxBytes = MAX_MEME_FILE_BYTES) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error('Файл не обрано'));
      return;
    }
    if (file.size > maxBytes) {
      const mb = (maxBytes / (1024 * 1024)).toFixed(1).replace(/\.0$/, '');
      reject(new Error(`Максимальний розмір файлу — ${mb} МБ`));
      return;
    }
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error('Не вдалося прочитати файл'));
    reader.readAsDataURL(file);
  });
}
