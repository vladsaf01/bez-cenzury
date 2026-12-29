import test from 'node:test';
import assert from 'node:assert/strict';
import { cacheTrack, download, playable, typedBlob } from '../hooks/playerSource.js';
import { cacheApi } from '../store.js';
import { loadOverrides } from '../meta.js';

const bytes = (...a) => Uint8Array.from(a);
const octet = (arr) => new Blob([Uint8Array.from(arr)], { type: 'application/octet-stream' });

test('typedBlob: пустой/null/уже audio не меняются', async () => {
  assert.equal(await typedBlob(null), null);
  const empty = new Blob([]);
  assert.equal(await typedBlob(empty), empty);
  const audio = new Blob([bytes(1, 2, 3)], { type: 'audio/mpeg' });
  assert.equal(await typedBlob(audio), audio);
});

test('typedBlob: определяет MIME по первым байтам (iOS-фикс)', async () => {
  const cases = [
    [[0, 0, 0, 16, 0x66, 0x74, 0x79, 0x70, 0x6d, 0x70, 0x34, 0x32], 'audio/mp4'],
    [[0x49, 0x44, 0x33, 3, 0, 0], 'audio/mpeg'],
    [[0xff, 0xfb, 0x90, 0x00], 'audio/mpeg'],
    [[0x4f, 0x67, 0x67, 0x53, 0, 2], 'audio/ogg'],
    [[0x66, 0x4c, 0x61, 0x43, 0, 0], 'audio/flac'],
  ];
  for (const [head, mime] of cases) {
    const src = octet(head);
    const out = await typedBlob(src);
    assert.notEqual(out, src);
    assert.equal(out.type, mime);
    assert.equal(out.size, src.size);
  }
});

test('typedBlob: неизвестные байты и ошибка slice возвращают исходный blob', async () => {
  const unknown = octet([1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]);
  assert.equal(await typedBlob(unknown), unknown);
  const broken = { size: 10, type: '', slice() { throw new Error('no slice'); } };
  assert.equal(await typedBlob(broken), broken);
});

test('playable: пустой blob — false, метаданные — true, ошибка — false, сбой URL — false', async () => {
  const realURL = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };
  const realAudio = globalThis.Audio;
  const created = [];
  const revoked = [];
  let mode = 'ok';
  class FakeAudio {
    constructor() { this.onloadedmetadata = null; this.onerror = null; }
    load() {
      queueMicrotask(() => {
        if (mode === 'ok' && this.onloadedmetadata) this.onloadedmetadata();
        if (mode === 'error' && this.onerror) this.onerror();
      });
    }
    pause() {}
    removeAttribute() {}
  }
  URL.createObjectURL = () => { created.push(1); return 'blob:test'; };
  URL.revokeObjectURL = (u) => revoked.push(u);
  globalThis.Audio = FakeAudio;
  try {
    assert.equal(await playable(new Blob([])), false);
    assert.equal(await playable(octet([0, 0, 0, 16, 0x66, 0x74, 0x79, 0x70])), true);
    assert.equal(revoked.length, 1);
    mode = 'error';
    assert.equal(await playable(octet([1, 2, 3])), false);
    URL.createObjectURL = () => { throw new Error('no url'); };
    assert.equal(await playable(octet([1, 2, 3])), false);
  } finally {
    URL.createObjectURL = realURL.create;
    URL.revokeObjectURL = realURL.revoke;
    if (realAudio === undefined) delete globalThis.Audio; else globalThis.Audio = realAudio;
  }
});

test('download: зеркало jsDelivr используется, если raw вернул ошибку', async () => {
  const realFetch = globalThis.fetch;
  const calls = [];
  globalThis.fetch = async (url) => {
    calls.push(String(url));
    if (String(url).includes('raw.githubusercontent.com')) return { ok: false, status: 404 };
    return { ok: true, blob: async () => new Blob([bytes(1, 2, 3)], { type: 'audio/mp4' }) };
  };
  try {
    const ok = await download('123', 5);
    assert.ok(ok instanceof Blob);
    assert.equal(calls.length, 2);
    assert.match(calls[0], /raw\.githubusercontent\.com\/fcensor-data\/FkCensorData_05\/main\/tracks\/123$/);
    assert.match(calls[1], /cdn\.jsdelivr\.net\/gh\/fcensor-data\/FkCensorData_05@main\/tracks\/123$/);
    globalThis.fetch = async () => { throw new Error('offline'); };
    assert.equal(await download('123', 5), null);
  } finally {
    globalThis.fetch = realFetch;
  }
});

// Простой фейковый IndexedDB + localStorage для cacheTrack/cacheApi.
function installCacheEnv() {
  const stores = new Map([['audio', new Map()], ['covers', new Map()]]);
  const ls = new Map();
  const realLS = globalThis.localStorage;
  const realIDB = globalThis.indexedDB;
  globalThis.localStorage = {
    getItem: (k) => (ls.has(k) ? ls.get(k) : null),
    setItem: (k, v) => { ls.set(k, String(v)); },
    removeItem: (k) => { ls.delete(k); },
  };
  globalThis.indexedDB = {
    open() {
      const req = { result: null, error: null, onsuccess: null, onerror: null, onupgradeneeded: null };
      const db = {
        objectStoreNames: { contains: (n) => stores.has(n) },
        createObjectStore: (n) => { stores.set(n, new Map()); return {}; },
        transaction() {
          const tx = { oncomplete: null, onerror: null, onabort: null, error: null };
          const done = () => queueMicrotask(() => { if (tx.oncomplete) tx.oncomplete(); });
          const store = (name) => {
            const map = stores.get(name);
            return {
              get(key) { const r = {}; queueMicrotask(() => { r.result = map.get(key); if (r.onsuccess) r.onsuccess(); done(); }); return r; },
              put(val, key) { const r = {}; queueMicrotask(() => { map.set(key, val); if (r.onsuccess) r.onsuccess(); done(); }); return r; },
              delete(key) { const r = {}; queueMicrotask(() => { map.delete(key); if (r.onsuccess) r.onsuccess(); done(); }); return r; },
              getAllKeys() { const r = {}; queueMicrotask(() => { r.result = [...map.keys()]; if (r.onsuccess) r.onsuccess(); done(); }); return r; },
            };
          };
          tx.objectStore = store;
          return tx;
        },
      };
      req.result = db;
      queueMicrotask(() => { req.onsuccess && req.onsuccess(); });
      return req;
    },
  };
  return { stores, ls, restore() {
    if (realLS === undefined) delete globalThis.localStorage; else globalThis.localStorage = realLS;
    if (realIDB === undefined) delete globalThis.indexedDB; else globalThis.indexedDB = realIDB;
  } };
}

test('cacheTrack: версия override инвалидирует старый кэш (W144)', async () => {
  const env = installCacheEnv();
  const realFetch = globalThis.fetch;
  const realURL = { create: URL.createObjectURL, revoke: URL.revokeObjectURL };
  const realAudio = globalThis.Audio;
  let fetched = [];
  class FakeAudio {
    set src(v) { this._src = v; }
    load() { queueMicrotask(() => this.onloadedmetadata && this.onloadedmetadata()); }
    pause() {}
    removeAttribute() {}
  }
  URL.createObjectURL = () => 'blob:x';
  URL.revokeObjectURL = () => {};
  globalThis.Audio = FakeAudio;
  const newBlob = new Blob([bytes(0, 0, 0, 16, 0x66, 0x74, 0x79, 0x70)], { type: 'audio/mp4' });
  globalThis.fetch = async (url) => {
    const u = String(url);
    if (u === './overrides.json') return { ok: true, json: async () => ({ '56554042': './media-override/56554042.m4a?v=2' }) };
    fetched.push(u);
    return { ok: true, blob: async () => newBlob };
  };
  try {
    await loadOverrides();
    // старый файл в кэше с прошлой версией override
    const oldBlob = new Blob([bytes(1, 2, 3)], { type: 'audio/mp4' });
    await cacheApi.del('56554042').catch(() => {});
    await cacheApi.put('56554042', oldBlob);
    cacheApi.setVersion('56554042', './media-override/56554042.m4a?v=1');
    assert.equal(await cacheTrack('56554042', 99), true);
    const stored = await cacheApi.get('56554042');
    assert.equal(stored, newBlob);
    assert.equal(cacheApi.version('56554042'), './media-override/56554042.m4a?v=2');
    assert.equal(fetched.length, 1);
    // повторный вызов: версия совпадает — файл берётся из кэша без сети
    assert.equal(await cacheTrack('56554042', 99), true);
    assert.equal(fetched.length, 1);
  } finally {
    globalThis.fetch = realFetch;
    URL.createObjectURL = realURL.create;
    URL.revokeObjectURL = realURL.revoke;
    if (realAudio === undefined) delete globalThis.Audio; else globalThis.Audio = realAudio;
    env.restore();
  }
});

test('cacheTrack: без сети возвращает false', async () => {
  const env = installCacheEnv();
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('offline'); };
  try {
    await loadOverrides();
    assert.equal(await cacheTrack('777', 1), false);
  } finally {
    globalThis.fetch = realFetch;
    env.restore();
  }
});
