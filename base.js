// Свежий список замен из репозитория сообщества: какие треки есть и в каком хранилище лежат.
const LIST_URL = 'https://raw.githubusercontent.com/fcensor-data/FkCensorData/main/list_v2.json';

// Возвращает карту «id трека → номер репозитория» и подписи, которые сообщество уже знает.
export async function fetchStorageMap() {
  const res = await fetch(LIST_URL, { mode: 'cors', cache: 'no-store' });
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

  return { map, info };
}
