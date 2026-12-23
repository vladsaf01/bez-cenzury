// Внешние обложки для треков без встроенной картинки: iTunes Search API,
// запасной — Deezer. Только точные совпадения названия и исполнителя.
import { fetchJson } from './network.js';

const CACHE_KEY = 'bez-cenzury.covers.v1';
const MAX_CACHE = 4000;
const CONCURRENCY = 2;
const GAP_MS = 200;
const ITUNES_TIMEOUT = 3500;
const DEEZER_TIMEOUT = 4000;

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

export function readExternalCover(id) {
  try {
    const rec = loadCache()[id];
    if (rec && rec.status === 'found' && typeof rec.url === 'string' && rec.url) return rec;
    if (rec && rec.status === 'none') return rec;
  } catch (e) {}
  return null;
}

const writeCache = (id, rec) => {
  try {
    const c = loadCache();
    c[id] = rec;
    const keys = Object.keys(c);
    if (keys.length > MAX_CACHE) {
      keys.sort((a, b) => (c[a].at || 0) - (c[b].at || 0));
      for (let i = 0; i < keys.length - MAX_CACHE; i++) delete c[keys[i]];
    }
    localStorage.setItem(CACHE_KEY, JSON.stringify(c));
  } catch (e) {}
};

// Нормализация названия: регистр, пробелы, ё/е, пометки в скобках и служебные слова.
const normTitle = (s) =>
  (s || '')
    .toString()
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/\([^)]*\)|\[[^\]]*\]|\{[^}]*\}/g, ' ')
    .replace(/\b(feat\.?|ft\.?|prod\.?|remix|remixed|official|audio|video|lyrics?|version|версия|ремикс)\b/gi, ' ')
    .replace(/[^0-9a-zа-я]+/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();

const artistList = (s) => {
  const text = (s || '')
    .toString()
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/\s+(?:feat\.?|ft\.?|with)\s+/gi, ',')
    .replace(/\s*&\s*/g, ',');
  return text
    .split(/[,;]/)
    .map((x) =>
      x
        .replace(/\([^)]*\)|\[[^\]]*\]/g, ' ')
        .replace(/[^0-9a-zа-я]+/gi, ' ')
        .replace(/\s+/g, ' ')
        .trim(),
    )
    .filter(Boolean);
};

const exactMatch = (track, candTitle, candArtist) => {
  const title = normTitle(track && track[2]);
  if (!title) return false;
  if (normTitle(candTitle) !== title) return false;
  const myArtists = artistList(track && track[1]);
  const theirArtists = artistList(candArtist);
  if (!myArtists.length || !theirArtists.length) return false;
  return myArtists.some((a) => theirArtists.includes(a));
};

let itunesDownUntil = 0;

const searchItunes = async (track) => {
  const title = (track && track[2]) || '';
  const artist = (track && track[1]) || '';
  const term = `${title} ${artist}`.trim();
  if (!term) return { responded: true, url: null };
  if (Date.now() < itunesDownUntil) return { responded: false, url: null };
  const url =
    'https://itunes.apple.com/search?' +
    `term=${encodeURIComponent(term)}&entity=song&country=ru&limit=25`;
  const data = await fetchJson(url, ITUNES_TIMEOUT);
  if (!data || !Array.isArray(data.results)) {
    // ВебВью не дал загрузить iTunes: ненадолго переключаемся на Deezer.
    itunesDownUntil = Date.now() + 60 * 1000;
    return { responded: false, url: null };
  }
  for (const r of data.results) {
    const candTitle = r && r.trackName;
    const candArtist = r && r.artistName;
    if (!exactMatch(track, candTitle, candArtist)) continue;
    const raw = (r && r.artworkUrl100) || '';
    const art = raw.replace(/\/\d+x\d+bb\.(jpg|png)$/i, '/600x600bb.$1');
    if (art) return { responded: true, url: art };
  }
  return { responded: true, url: null };
};

const searchDeezer = async (track) => {
  const title = (track && track[2]) || '';
  const artist = (track && track[1]) || '';
  const q = `${title} ${artist}`.trim();
  if (!q) return { responded: true, url: null };
  const url =
    'https://api.deezer.com/search?' +
    `q=${encodeURIComponent(q)}&limit=25`;
  const data = await fetchJson(url, DEEZER_TIMEOUT);
  if (!data || !Array.isArray(data.data)) return { responded: false, url: null };
  for (const r of data.data) {
    if (!r) continue;
    const names = [];
    if (r.artist && r.artist.name) names.push(r.artist.name);
    if (Array.isArray(r.contributors)) {
      for (const c of r.contributors) if (c && c.name) names.push(c.name);
    }
    const candArtist = names.join(', ');
    if (!exactMatch(track, r.title, candArtist)) continue;
    const album = r.album || {};
    let art = album.cover_big || album.cover_xl || album.cover_medium || '';
    if (art) art = art.replace(/\/\d+x\d+-/, '/600x600-');
    if (art) return { responded: true, url: art };
  }
  return { responded: true, url: null };
};

const searchTrack = async (track) => {
  let responded = false;
  try {
    const it = await searchItunes(track);
    if (it && it.url) return { status: 'found', url: it.url };
    if (it && it.responded) responded = true;
  } catch (e) {}
  try {
    const dz = await searchDeezer(track);
    if (dz && dz.url) return { status: 'found', url: dz.url };
    if (dz && dz.responded) responded = true;
  } catch (e) {}
  // Если оба провайдера не ответили (нет сети) — не кэшируем «не найдено»,
  // чтобы при следующем показе попробовать снова.
  return responded ? { status: 'none' } : null;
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
    .then(() => searchTrack(job.track))
    .catch(() => null)
    .then((res) => {
      if (res) writeCache(job.id, { ...res, at: Date.now() });
      job.resolve(res);
    })
    .then(() => {
      active -= 1;
      pending.delete(job.id);
      pump();
    });
  pump();
};

export function findExternalCover(track) {
  const id = track && track[0];
  if (!id) return Promise.resolve(null);
  const cached = readExternalCover(id);
  if (cached) return Promise.resolve(cached);
  if (pending.has(id)) return pending.get(id);
  const p = new Promise((resolve) => {
    queue.push({ id, track, resolve });
    pump();
  });
  pending.set(id, p);
  return p;
}
