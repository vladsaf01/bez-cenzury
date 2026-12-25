// Оффлайн-кэш треков на телефоне: IndexedDB для звука и обложек, localStorage для порядка.
const DB_NAME = 'bez-cenzury.v1';
const DB_VERSION = 2;
const INDEX_KEY = 'bez-cenzury.cache.v1';
const MAX_TRACKS = 300;
const VER_KEY = 'bez-cenzury.cachever.v1';

let dbPromise = null;

function openDb() {
  if (dbPromise) return dbPromise;
  dbPromise = new Promise((resolve, reject) => {
    let req;
    try {
      req = indexedDB.open(DB_NAME, DB_VERSION);
    } catch (e) {
      reject(e);
      return;
    }
    req.onupgradeneeded = () => {
      const d = req.result;
      if (!d.objectStoreNames.contains('audio')) d.createObjectStore('audio');
      if (!d.objectStoreNames.contains('covers')) d.createObjectStore('covers');
    };
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error || new Error('indexedDB'));
    req.onblocked = () => reject(new Error('blocked'));
  });
  return dbPromise;
}

async function withStore(storeName, mode, fn) {
  const d = await openDb();
  return new Promise((resolve, reject) => {
    const tx = d.transaction(storeName, mode);
    const store = tx.objectStore(storeName);
    let result;
    tx.oncomplete = () => resolve(result);
    tx.onerror = () => reject(tx.error || new Error('tx'));
    tx.onabort = () => reject(tx.error || new Error('abort'));
    try {
      const req = fn(store);
      if (req) {
        req.onsuccess = () => {
          result = req.result;
        };
        req.onerror = () => reject(req.error);
      }
    } catch (e) {
      reject(e);
    }
  });
}

function readIndex() {
  try {
    const v = JSON.parse(localStorage.getItem(INDEX_KEY));
    return Array.isArray(v) ? v.filter((x) => x && typeof x.id === 'string') : [];
  } catch (e) {
    return [];
  }
}

function writeIndex(list) {
  try {
    localStorage.setItem(INDEX_KEY, JSON.stringify(list));
  } catch (e) {}
}

function readVersions() {
  try {
    const v = JSON.parse(localStorage.getItem(VER_KEY));
    return v && typeof v === 'object' && !Array.isArray(v) ? v : {};
  } catch (e) {
    return {};
  }
}

function writeVersions(map) {
  try {
    localStorage.setItem(VER_KEY, JSON.stringify(map));
  } catch (e) {}
}

function forgetVersion(id) {
  const map = readVersions();
  if (id in map) {
    delete map[id];
    writeVersions(map);
  }
}

async function evict(list) {
  let ix = list;
  let out = 0;
  while (ix.length > MAX_TRACKS) {
    const oldest = ix.shift();
    try {
      await withStore('audio', 'readwrite', (s) => s.delete(oldest.id));
      await withStore('covers', 'readwrite', (s) => s.delete(oldest.id));
    } catch (e) {}
    forgetVersion(oldest.id);
    out += 1;
  }
  writeIndex(ix);
  return out;
}

export const cacheApi = {
  available: async () => {
    try {
      await openDb();
      return true;
    } catch (e) {
      return false;
    }
  },

  list: async () => {
    try {
      const keys = await withStore('audio', 'readonly', (s) => s.getAllKeys());
      return new Set((keys || []).map(String));
    } catch (e) {
      return new Set();
    }
  },

  get: async (id) => {
    try {
      const v = await withStore('audio', 'readonly', (s) => s.get(id));
      return v instanceof Blob ? v : null;
    } catch (e) {
      return null;
    }
  },

  put: async (id, blob) => {
    const store = async () => withStore('audio', 'readwrite', (s) => s.put(blob, id));
    try {
      await store();
    } catch (e) {
      // Место кончилось или кэш сломался: выкидываем половину и пробуем ещё раз.
      const ix = readIndex();
      const half = ix.slice(0, Math.max(1, Math.floor(ix.length / 2)));
      for (const x of half) {
        try {
          await withStore('audio', 'readwrite', (s) => s.delete(x.id));
          await withStore('covers', 'readwrite', (s) => s.delete(x.id));
        } catch (err) {}
        forgetVersion(x.id);
      }
      writeIndex(ix.slice(half.length));
      await store();
    }
    const ix = readIndex().filter((x) => x.id !== id);
    ix.push({ id, at: Date.now(), size: blob.size || 0 });
    await evict(ix);
  },

  del: async (id) => {
    try {
      await withStore('audio', 'readwrite', (s) => s.delete(id));
      await withStore('covers', 'readwrite', (s) => s.delete(id));
    } catch (e) {}
    writeIndex(readIndex().filter((x) => x.id !== id));
    forgetVersion(id);
  },

  // Версия файла в кэше: для подменённых треков (overrides.json) она должна
  // совпадать с текущей ссылкой, иначе старый файл в кэше считается устаревшим.
  version: (id) => String(readVersions()[id] || ''),

  setVersion: (id, v) => {
    if (!v) {
      forgetVersion(id);
      return;
    }
    const map = readVersions();
    map[id] = String(v);
    writeVersions(map);
  },

  getCover: async (id) => {
    try {
      const v = await withStore('covers', 'readonly', (s) => s.get(id));
      return v instanceof Blob ? v : null;
    } catch (e) {
      return null;
    }
  },

  putCover: async (id, blob) => {
    try {
      await withStore('covers', 'readwrite', (s) => s.put(blob, id));
    } catch (e) {}
  },

  delCover: async (id) => {
    try {
      await withStore('covers', 'readwrite', (s) => s.delete(id));
    } catch (e) {}
  },

  // Сколько места занимает скачанное: сумма размеров файлов из индекса.
  usage: async () => {
    const ix = readIndex();
    let fixed = false;
    // Старые записи без размера: досчитываем один раз и запоминаем.
    for (const x of ix) {
      if (x.size) continue;
      try {
        const b = await withStore('audio', 'readonly', (st) => st.get(x.id));
        if (b && b.size) {
          x.size = b.size;
          fixed = true;
        }
      } catch (e) {}
    }
    if (fixed) writeIndex(ix);
    const known = ix.reduce((sum, x) => sum + (x.size || 0), 0);
    if (known) return known;
    try {
      if (navigator.storage && navigator.storage.estimate) {
        const est = await navigator.storage.estimate();
        return est.usage || 0;
      }
    } catch (e) {}
    return 0;
  },

  // Стереть все скачанные треки и обложки.
  clearAll: async () => {
    try {
      const keys = await withStore('audio', 'readonly', (x) => x.getAllKeys());
      for (const k of keys || []) {
        await withStore('audio', 'readwrite', (x) => x.delete(k));
        await withStore('covers', 'readwrite', (x) => x.delete(k));
      }
    } catch (e) {}
    writeIndex([]);
    writeVersions({});
  },

  // Просим систему не вычищать наш кэш при нехватке места.
  persist: async () => {
    try {
      if (navigator.storage && navigator.storage.persist) await navigator.storage.persist();
    } catch (e) {}
  },
};
