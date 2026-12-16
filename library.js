// Логика над библиотекой: сборка списка треков, артисты, что показать на экране.
import { BASE, HIDDEN } from './constants.js';
import {
  compileQuery,
  idIn,
  inArtist,
  matches,
  norm,
  parts,
  prepareText,
  scorePrepared,
} from './format.js';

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

// Похожие исполнители: кто поёт с этим артистом в совместных треках.
// Только существующие в базе, по убыванию числа совместных треков.
export function similarArtists(tracks, artist, known) {
  if (!artist || !known) return [];
  const counts = new Map();
  for (const t of tracks) {
    if (!inArtist(t, artist)) continue;
    const names = parts(t[1]);
    if (names.length < 2) continue;
    for (const name of names) {
      if (name === artist || !known.has(name)) continue;
      counts.set(name, (counts.get(name) || 0) + 1);
    }
  }
  return [...counts.entries()].sort(
    (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], 'ru'),
  );
}

// «Часто слушаю» у исполнителя: до пяти его треков из истории по счётчику прослушиваний.
export function artistTopTracks({ tracks, byId, history = [], artist, limit = 5 }) {
  if (!artist || !byId) return [];
  const seen = new Set();
  const rows = [];
  for (const h of history) {
    if (!h || !h.id || seen.has(h.id)) continue;
    seen.add(h.id);
    const t = byId.get(h.id);
    if (!t || !inArtist(t, artist)) continue;
    rows.push({ t, count: Number(h.count) || 1, at: Number(h.at) || 0 });
  }
  rows.sort((a, b) => b.count - a.count || b.at - a.at);
  return rows.slice(0, limit).map((x) => x.t);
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
  dislikes = [],
  history = [],
  historyMode = 'recent',
  artistSort = 'base',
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
  else if (screen === 'disliked') list = dislikes.map((x) => byId.get(x)).filter(Boolean);
  else if (screen === 'history') {
    const ordered = history.slice().sort((a, b) =>
      historyMode === 'frequent' ? b.count - a.count || b.at - a.at : b.at - a.at,
    );
    list = ordered.map((x) => byId.get(x.id)).filter(Boolean);
  }
  else if (screen === 'news') list = newsIds.map((x) => byId.get(x)).filter(Boolean);
  else if (screen === 'yandex') list = seedIds.map((x) => byId.get(x)).filter(Boolean);
  else if (screen === 'folder')
    list = (((folders.find((f) => f.id === folderId) || {}).ids) || [])
      .map((id) => byId.get(id))
      .filter(Boolean);
  else if (screen === 'cached') list = tracks.filter((t) => cached.has(t[0]));
  else if (screen === 'artist') {
    list = tracks.filter((t) => inArtist(t, artist));
    if (artistSort === 'alpha') {
      list = list.slice().sort(
        (a, b) =>
          (a[2] || '').toLowerCase().localeCompare((b[2] || '').toLowerCase(), 'ru') ||
          (a[1] || '').localeCompare(b[1] || '', 'ru'),
      );
    }
  }
  else list = tracks;

  // Ссылка или номер трека показывают его, даже если это скрытый дубль.
  const id = idIn(query);
  if (id) return [byId.get(id)].filter(Boolean);
  return query ? list.filter((t) => matches(`${t[1]} ${t[2]}`, query)) : list;
}

// Подготовленные строки для поиска кэшируем по массиву: 3000 треков не
// пересобираются на каждую букву запроса.
const prepared = new WeakMap();
function ranked(list, textOf, q) {
  let rows = prepared.get(list);
  if (!rows) {
    rows = list.map((item) => ({ item, p: prepareText(textOf(item)) }));
    prepared.set(list, rows);
  }
  const hits = [];
  for (let i = 0; i < rows.length; i++) {
    const score = scorePrepared(rows[i].p, q);
    if (score > 0) hits.push({ item: rows[i].item, score, i });
  }
  hits.sort((a, b) => b.score - a.score || a.i - b.i);
  return hits.map((x) => x.item);
}

// Поиск сразу по трём разделам: треки, исполнители, папки.
// query пустой -> null (обычный список); короче 2 букв -> short без выдачи.
export function searchLibrary({ tracks, artists, folders, query, byId }) {
  if (!query || !String(query).trim()) return null;
  const q = compileQuery(query);
  if (!q || q.short) return { active: true, short: true, tracks: [], artists: [], folders: [] };
  const id = idIn(query);
  if (id) {
    const t = byId.get(id);
    return { active: true, short: false, tracks: t ? [t] : [], artists: [], folders: [] };
  }
  return {
    active: true,
    short: false,
    tracks: ranked(tracks, (t) => `${t[1] || ''} ${t[2] || ''}`, q),
    artists: ranked(artists, (a) => a[0], q),
    folders: ranked(folders, (f) => f.name, q),
  };
}

// Подсказка на пустом списке: что делать, если здесь пока ничего нет.
export function emptyHint(screen) {
  switch (screen) {
    case 'liked':
      return 'Пока пусто. Жми сердечко у трека — он появится здесь и останется на телефоне.';
    case 'disliked':
      return 'Пока пусто. Жми «Мне не нравится» в меню трека или в плеере — такой трек не будет попадаться в случайных выборках.';
    case 'history':
      return 'Пока пусто. Запусти любой трек — он появится здесь.';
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
    case 'disliked':
      return 'Мне не нравится';
    case 'history':
      return 'Недавно слушал';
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
