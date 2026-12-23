// Фото исполнителей из Deezer: только точное совпадение имени, кэш и очередь.
import { fetchJson } from './network.js';

const CACHE_KEY = 'bez-cenzury.artists.v1';
const MAX_CACHE = 3000;
const CONCURRENCY = 2;
const GAP_MS = 200;
const TIMEOUT_MS = 4000;

let cache = null;

const loadCache = () => {
  if (cache) return cache;
  try {
    const raw = JSON.parse(localStorage.getItem(CACHE_KEY) || '{}');
    cache = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
  } catch (e) {
    cache = {};
  }
  return cache;
};

const norm = (s) =>
  (s || '')
    .toString()
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^0-9a-zа-я]+/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const keyFor = (name) => norm(name);

export function readArtistPhoto(name) {
  try {
    const rec = loadCache()[keyFor(name)];
    if (rec && rec.status === 'found' && validPhotoUrl(rec.url)) return rec;
    if (rec && rec.status === 'none') return rec;
  } catch (e) {}
  return null;
}

const validPhotoUrl = (u) =>
  typeof u === 'string' &&
  /^https:\/\/cdn-images\.dzcdn\.net\/images\/artist\/[0-9a-f]{8,}\//i.test(u);

export function artistPhotoUrl(name) {
  const rec = readArtistPhoto(name);
  return rec && rec.status === 'found' ? rec.url : null;
}

const writeCache = (key, rec) => {
  try {
    const c = loadCache();
    c[key] = rec;
    const keys = Object.keys(c);
    if (keys.length > MAX_CACHE) {
      keys.sort((a, b) => (c[a].at || 0) - (c[b].at || 0));
      for (let i = 0; i < keys.length - MAX_CACHE; i++) delete c[keys[i]];
    }
    localStorage.setItem(CACHE_KEY, JSON.stringify(c));
  } catch (e) {}
};

const searchArtist = async (name) => {
  const want = norm(name);
  if (!want) return { responded: true, url: null };
  const url =
    'https://api.deezer.com/search/artist?' +
    `q=${encodeURIComponent(name)}&limit=25`;
  const data = await fetchJson(url, TIMEOUT_MS);
  if (!data || !Array.isArray(data.data)) return { responded: false, url: null };
  for (const r of data.data) {
    if (!r || norm(r.name) !== want) continue;
    const art = r.picture_big || r.picture_xl || r.picture_medium || '';
    if (validPhotoUrl(art)) return { responded: true, url: art };
  }
  return { responded: true, url: null };
};

const queue = [];
const pending = new Map();
let active = 0;
let lastStart = 0;
let pumpTimer = null;

const pump = () => {
  if (active >= CONCURRENCY || !queue.length) return;
  const wait = lastStart + GAP_MS - Date.now();
  if (wait > 0) {
    if (!pumpTimer) {
      pumpTimer = setTimeout(() => {
        pumpTimer = null;
        pump();
      }, wait);
    }
    return;
  }
  const job = queue.shift();
  active += 1;
  lastStart = Date.now();
  Promise.resolve()
    .then(() => searchArtist(job.name))
    .catch(() => null)
    .then((res) => {
      if (res) {
        const rec = res.url ? { status: 'found', url: res.url, at: Date.now() } : { status: 'none', at: Date.now() };
        writeCache(job.key, rec);
        if (res.url) {
          try {
            window.dispatchEvent(new CustomEvent('artistphoto', { detail: job.name }));
          } catch (e) {}
        }
        job.resolve(rec);
      } else {
        job.resolve(null);
      }
    })
    .then(() => {
      active -= 1;
      pending.delete(job.key);
      pump();
    });
  pump();
};

export function findArtistPhoto(name) {
  const key = keyFor(name);
  if (!key) return Promise.resolve(null);
  const cached = readArtistPhoto(name);
  if (cached) return Promise.resolve(cached);
  if (pending.has(key)) return pending.get(key);
  const p = new Promise((resolve) => {
    queue.push({ key, name, resolve });
    pump();
  });
  pending.set(key, p);
  return p;
}
