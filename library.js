// Логика над библиотекой: сборка списка треков, артисты, что показать на экране.
import { BASE, HIDDEN } from './constants.js';
import { idIn, inArtist, matches, norm, parts } from './format.js';

const byArtist = (a, b) => (a[1] || '').toLowerCase().localeCompare((b[1] || '').toLowerCase(), 'ru');

export function buildTracks(extra) {
  if (!extra.length) return BASE;
  return [...BASE, ...extra].sort(byArtist);
}

// В базе есть повторы: одинаковый артист и название в двух файлах. В общих
// списках оставляем один, но byId строится по всем — папки и лайки не теряют трек.
export function dedupeTracks(tracks) {
  const seen = new Set();
  const out = [];
  for (const t of tracks) {
    const key = `${norm(t[1])}|${norm(t[2]).replace(/\s+/g, ' ')}`;
    if (seen.has(key)) continue;
    seen.add(key);
    out.push(t);
  }
  return out;
}

export function buildById(tracks) {
  const m = new Map();
  for (const t of tracks) m.set(t[0], t);
  return m;
}

// Один артист — одна строка, даже если он поёт в совместных треках.
export function collectArtists(tracks) {
  const count = new Map();
  for (const t of tracks) {
    for (const name of parts(t[1])) count.set(name, (count.get(name) || 0) + 1);
  }
  return [...count.entries()].sort((a, b) => a[0].localeCompare(b[0], 'ru'));
}

// Закреплённые, которых нет в базе, в список не тянем: строка была бы пустой.
export function pinOrder(tracks, pins) {
  return pins.filter((name) => !HIDDEN.includes(name) && tracks.some((t) => inArtist(t, name)));
}

export function splitArtist(tracks, artist) {
  let solo = 0;
  let shared = 0;
  for (const t of tracks) {
    if (!inArtist(t, artist)) continue;
    if (parts(t[1]).length > 1) shared += 1;
    else solo += 1;
  }
  return { solo, shared };
}

// pins — массив имён в том порядке, в каком их расставил пользователь.
export function orderArtists(allArtists, query, pins) {
  const list = query ? allArtists.filter(([n]) => matches(n, query)) : allArtists;
  const rank = new Map(pins.map((name, i) => [name, i]));
  const first = [];
  const rest = [];
  for (const entry of list) (rank.has(entry[0]) ? first : rest).push(entry);
  first.sort((a, b) => rank.get(a[0]) - rank.get(b[0]));
  return { first, rest };
}

// Что попадёт в список на текущем экране, с учётом поиска и ссылки на трек.
export function pickVisible({
  screen,
  likes,
  byId,
  seedIds,
  folders,
  folderId,
  cached,
  artist,
  query,
  tracks,
  newsIds = [],
  yandexAll = [],
  local = [],
}) {
  if (screen === 'artists') return [];

  // Скачанное из сети: свои файлы, своего поиска.
  if (screen === 'downloaded') {
    return query ? local.filter((t) => matches(`${t[1]} ${t[2]}`, query)) : local;
  }

  // Весь плейлист Яндекса: то, чего нет в базе, показываем серым без звука.
  if (screen === 'yandexall') {
    const all = yandexAll.map((row) => byId.get(row[0]) || [row[0], row[1], row[2], row[3], -1]);
    return query ? all.filter((t) => matches(`${t[1]} ${t[2]}`, query)) : all;
  }

  let list;
  if (screen === 'liked') list = likes.map((x) => byId.get(x)).filter(Boolean);
  else if (screen === 'news') list = newsIds.map((x) => byId.get(x)).filter(Boolean);
  else if (screen === 'yandex') list = seedIds.map((x) => byId.get(x)).filter(Boolean);
  else if (screen === 'folder')
    list = (((folders.find((f) => f.id === folderId) || {}).ids) || [])
      .map((id) => byId.get(id))
      .filter(Boolean);
  else if (screen === 'cached') list = tracks.filter((t) => cached.has(t[0]));
  else if (screen === 'artist') list = tracks.filter((t) => inArtist(t, artist));
  else list = tracks;

  // Ссылка или номер трека показывают его, даже если это скрытый дубль.
  const id = idIn(query);
  if (id) return [byId.get(id)].filter(Boolean);
  return query ? list.filter((t) => matches(`${t[1]} ${t[2]}`, query)) : list;
}

// Подсказка на пустом списке: что делать, если здесь пока ничего нет.
export function emptyHint(screen) {
  switch (screen) {
    case 'liked':
      return 'Пока пусто. Жми сердечко у трека — он появится здесь и останется на телефоне.';
    case 'cached':
      return 'Ничего не скачано. Жми ↓ у трека — он будет играть без сети.';
    case 'all':
      return 'Такого трека в базе нет.';
    case 'news':
      return 'Новых треков пока нет — база проверяется раз в 6 часов.';
    case 'yandexall':
      return 'Ничего не нашлось в плейлисте.';
    case 'downloaded':
      return 'Пока пусто. Жми «Новый заказ» — найду трек в сети и скачаю сюда.';
    default:
      return '';
  }
}

export function screenTitle(screen, { artist, folderName }) {
  switch (screen) {
    case 'liked':
      return 'Мне нравится';
    case 'yandex':
      return 'Яндекс Музыка';
    case 'folder':
      return folderName;
    case 'cached':
      return 'Скачано';
    case 'artists':
      return 'Исполнители';
    case 'news':
      return 'Что нового';
    case 'yandexall':
      return 'Плейлист Яндекса';
    case 'downloaded':
      return 'Заказать трек';
    case 'artist':
      return artist;
    default:
      return 'Все треки';
  }
}
