// Свежий список замен из репозитория сообщества: какие треки есть и в каком хранилище лежат.
const LIST_URL = 'https://raw.githubusercontent.com/fcensor-data/FkCensorData/main/list_v2.json';
const README_URL = 'https://raw.githubusercontent.com/fcensor-data/FkCensorData/main/README.md';

const unescape = (s) =>
  s
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");

// В README сообщества у каждого трека есть строка с названием и исполнителями.
export function parseReadme(text) {
  const meta = new Map();
  for (const line of String(text || '').split('\n')) {
    const tm = line.match(/\[([^\]]+)\]\(https?:\/\/music\.yandex\.ru\/track\/(\d+)\)/);
    if (!tm) continue;
    const title = unescape(tm[1]).trim();
    const tail = line.slice((tm.index || 0) + tm[0].length);
    const names = [];
    for (const m of tail.matchAll(/\[([^\]]+)\]\(https?:\/\/music\.yandex\.ru\/artist\/\d+\)/g)) {
      const name = unescape(m[1]).trim();
      if (name && !names.includes(name)) names.push(name);
    }
    if (title && names.length) meta.set(tm[2], { title, artist: names.join(', ') });
  }
  return meta;
}

export async function fetchReadmeMeta() {
  try {
    const res = await fetch(README_URL, { mode: 'cors', cache: 'force-cache' });
    if (!res.ok) return new Map();
    return parseReadme(await res.text());
  } catch (e) {
    return new Map();
  }
}

// Возвращает карту «id трека → номер репозитория» и подписи, которые сообщество уже знает.
export async function fetchStorageMap() {
  const [res, readme] = await Promise.all([
    fetch(LIST_URL, { mode: 'cors', cache: 'no-store' }),
    fetchReadmeMeta(),
  ]);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const src = data && data.sources && data.sources[0];
  if (!src || !Array.isArray(src.tracksStorages)) throw new Error('формат списка изменился');

  const map = new Map();
  src.tracksStorages.forEach((storage, i) => {
    const ids = storage && storage.trackIds;
    if (!Array.isArray(ids)) return;
    for (const entry of ids) {
      const id = String(entry && typeof entry === 'object' ? entry.id : entry);
      if (!map.has(id)) map.set(id, i + 1);
    }
  });

  const info = new Map();
  const known = src.tracks || {};
  for (const [id, v] of Object.entries(known)) {
    if (!v || typeof v !== 'object') continue;
    const title = typeof v.title === 'string' ? v.title : '';
    const artists = Array.isArray(v.artists) ? v.artists.map((a) => a && a.name).filter(Boolean).join(', ') : '';
    if (title || artists) info.set(id, { title, artist: artists });
  }

  return { map, info, readme };
}
