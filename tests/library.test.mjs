import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildTracks,
  dedupeTracks,
  buildById,
  collectArtists,
  pinOrder,
  splitArtist,
  similarArtists,
  artistTopTracks,
  orderArtists,
  pickVisible,
  searchLibrary,
  emptyHint,
} from '../library.js';
import { BASE, HIDDEN } from '../constants.js';

const T = (id, artist, title, dur = 100, repo = 1) => [String(id), artist, title, dur, repo];
const tracks = [
  T(1, 'Баста', 'Сансара'),
  T(2, 'Баста, Scriptonite', 'Побег'),
  T(3, 'Скриптонит', 'Положение'),
  T(4, 'Скриптонит', 'Положение', 101, 2), // дубль по артисту и названию
  T(5, 'Ёлка', 'Прованс'),
];

test('buildTracks: пустой extra даёт BASE, непустой — сортирует по артисту', () => {
  assert.equal(buildTracks([]), BASE);
  const extra = [T(777777, 'Ааа', 'Песня')];
  const res = buildTracks(extra);
  assert.equal(res.length, BASE.length + 1);
  assert.ok(res.some((t) => t[0] === '777777'));
  for (let i = 1; i < res.length; i++) {
    assert.ok((res[i - 1][1] || '').toLowerCase().localeCompare((res[i][1] || '').toLowerCase(), 'ru') <= 0, 'порядок по артисту');
  }
  // для 'folder' подсказка формируется на экране (emptyHint('folder') === '')
  assert.equal(emptyHint('folder'), '');
});

test('dedupeTracks: первый дубль остаётся, уникальные сохраняются', () => {
  const out = dedupeTracks(tracks);
  assert.equal(out.length, 4);
  assert.ok(out.some((t) => t[0] === '1'));
  assert.ok(out.some((t) => t[0] === '3'));
  assert.ok(!out.some((t) => t[0] === '4'));
  assert.ok(out.some((t) => t[0] === '5'));
  // регистр и лишние пробелы не мешают дедупликации
  const out2 = dedupeTracks([T(10, 'Баста', 'Сансара'), T(11, '  БАСТА ', 'сансара ')]);
  assert.equal(out2.length, 1);
});

test('buildById: все треки, включая дубли', () => {
  const m = buildById(tracks);
  assert.equal(m.size, 5); // все id, включая дубль по названию (id 4)
  assert.equal(m.get('4')[2], 'Положение');
});

test('collectArtists: совместные треки дают отдельные строки, сортировка ru', () => {
  const artists = collectArtists(tracks);
  const names = artists.map(([n]) => n);
  assert.ok(names.includes('Баста'));
  assert.ok(names.includes('Scriptonite'));
  assert.ok(names.includes('Скриптонит'));
  assert.ok(names.includes('Ёлка'));
  const b = artists.find(([n]) => n === 'Баста');
  assert.equal(b[1], 2);
  const sorted = names.slice().sort((a, b) => a.localeCompare(b, 'ru'));
  assert.deepEqual(names, sorted);
});

test('pinOrder: скрытые и отсутствующие не попадают', () => {
  const pins = ['Баста', ...HIDDEN, 'НетТакого'];
  const out = pinOrder(tracks, pins);
  assert.deepEqual(out, ['Баста']);
});

test('splitArtist и similarArtists', () => {
  assert.deepEqual(splitArtist(tracks, 'Баста'), { solo: 1, shared: 1 });
  assert.deepEqual(splitArtist(tracks, 'Scriptonite'), { solo: 0, shared: 1 });
  const known = new Set(['Баста', 'Scriptonite', 'Скриптонит']);
  assert.deepEqual(similarArtists(tracks, 'Баста', known), [['Scriptonite', 1]]);
  assert.deepEqual(similarArtists(tracks, 'Scriptonite', known), [['Баста', 1]]);
  assert.deepEqual(similarArtists(tracks, 'Баста', null), []);
});

test('artistTopTracks: сортировка по count, затем at, лимит и уникальность', () => {
  const byId = buildById(tracks);
  const history = [
    { id: '1', count: 2, at: 10 },
    { id: '5', count: 5, at: 5 },
    { id: '1', count: 100, at: 100 }, // дубль id не учитывается
    { id: '3', count: 5, at: 8 },
    { id: 'нет', count: 99, at: 99 },
  ];
  const top = artistTopTracks({ tracks, byId, history, artist: 'Скриптонит' });
  assert.deepEqual(top.map((t) => t[0]), ['3']);
  const all = artistTopTracks({ tracks, byId, history, artist: 'Баста', limit: 1 });
  assert.deepEqual(all.map((t) => t[0]), ['1']);
});

test('orderArtists: закреплённые первыми в своём порядке, остальные после', () => {
  const all = collectArtists(tracks);
  const { first, rest } = orderArtists(all, '', ['Скриптонит', 'Ёлка']);
  assert.deepEqual(first.map(([n]) => n), ['Скриптонит', 'Ёлка']);
  assert.ok(rest.every(([n]) => !['Скриптонит', 'Ёлка'].includes(n)));
  const q = orderArtists(all, 'баста', ['Скриптонит']);
  assert.ok(q.first.length === 0);
  assert.ok(q.rest.some(([n]) => n === 'Баста'));
});

test('pickVisible: liked/disliked/history/news/yandex/folder/cached/artist', () => {
  const byId = buildById(tracks);
  const base = { byId, tracks, query: '', likes: ['1', '404'], dislikes: ['5', 'nope'], folders: [{ id: 'f1', ids: ['2', '404'] }], folderId: 'f1', cached: new Set(['3']), seedIds: ['2'], newsIds: ['5', '404'] };
  const ids = (opts) => pickVisible({ screen: 'all', ...base, ...opts }).map((t) => t[0]);
  assert.deepEqual(ids({ screen: 'artists' }), []);
  assert.deepEqual(ids({ screen: 'liked' }), ['1']);
  assert.deepEqual(ids({ screen: 'disliked' }), ['5']);
  assert.deepEqual(ids({ screen: 'news' }), ['5']);
  assert.deepEqual(ids({ screen: 'yandex' }), ['2']);
  assert.deepEqual(ids({ screen: 'folder' }), ['2']);
  assert.deepEqual(ids({ screen: 'cached' }), ['3']);
  assert.deepEqual(ids({ screen: 'artist', artist: 'Баста' }), ['1', '2']);
  assert.deepEqual(ids({ screen: 'artist', artist: 'Баста', artistSort: 'alpha' }), ['2', '1']);
  assert.deepEqual(ids({ screen: 'all' }), ['1', '2', '3', '4', '5']);
});

test('pickVisible: история recent/frequent, поиск, yandexall, downloaded, ссылка на id', () => {
  const byId = buildById(tracks);
  const history = [
    { id: '1', count: 1, at: 50 },
    { id: '5', count: 9, at: 10 },
    { id: '404', count: 1, at: 60 },
  ];
  const ids = (opts) => pickVisible({ screen: 'all', byId, tracks, query: '', likes: [], dislikes: [], folders: [], cached: new Set(), artist: '', ...opts }).map((t) => t[0]);
  assert.deepEqual(ids({ screen: 'history', history, historyMode: 'recent' }), ['1', '5']);
  assert.deepEqual(ids({ screen: 'history', history, historyMode: 'frequent' }), ['5', '1']);
  assert.deepEqual(ids({ screen: 'all', query: 'сансара' }), ['1']);
  assert.deepEqual(ids({ screen: 'all', query: 'баста' }), ['1', '2']);
  // ссылка на id показывает трек, даже если он не подходит по фильтру экрана
  const byId2 = new Map(byId);
  byId2.set('1234567', T(1234567, 'Новый', 'Трек'));
  assert.deepEqual(ids({ screen: 'liked', byId: byId2, query: 'https://music.yandex.ru/track/1234567' }), ['1234567']);
  assert.deepEqual(ids({ screen: 'downloaded', local: [T(1, 'Баста', 'Сансара'), T(5, 'Ёлка', 'Прованс')], query: 'ёлка' }), ['5']);
  assert.deepEqual(ids({ screen: 'downloaded', local: [T(1, 'Баста', 'Сансара')] }), ['1']);
  const all = pickVisible({ screen: 'yandexall', byId, yandexAll: [['1', 'Баста', 'Сансара', 100], ['999', 'Новый', 'Трек', 50]], tracks: [] });
  assert.deepEqual(all.map((t) => [t[0], t[4]]), [['1', 1], ['999', -1]]);
});

test('searchLibrary: пустой, короткий, id и поиск по разделам', () => {
  const byId = buildById(tracks);
  const args = { tracks, artists: collectArtists(tracks), folders: [{ id: '1', name: 'В дорогу' }], byId };
  assert.equal(searchLibrary({ ...args, query: '' }), null);
  assert.equal(searchLibrary({ ...args, query: '   ' }), null);
  const short = searchLibrary({ ...args, query: 'б' });
  assert.equal(short.active, true);
  assert.equal(short.short, true);
  assert.deepEqual(short.tracks, []);
  const idq = searchLibrary({ ...args, query: '1' });
  assert.equal(idq.short, true); // одна цифра — короткий запрос
  const idq2 = searchLibrary({ ...args, query: '0000001' });
  assert.deepEqual(idq2.tracks, []); // id из 6+ цифр, которого нет в базе
  const byId2 = new Map([['1234567', T(1234567, 'Баста', 'Сансара')]]);
  const idq3 = searchLibrary({ ...args, byId: byId2, query: 'https://music.yandex.ru/track/1234567' });
  assert.deepEqual(idq3.tracks.map((t) => t[0]), ['1234567']);
  const res = searchLibrary({ ...args, query: 'скриптонит' });
  assert.deepEqual(res.tracks.map((t) => t[0]), ['3', '4', '2']);
  assert.ok(res.artists.some(([n]) => n === 'Скриптонит'));
  assert.deepEqual(res.folders, []);
});

test('emptyHint: у каждого экрана есть подсказка', () => {
  for (const s of ['liked', 'disliked', 'history', 'cached', 'all', 'news', 'yandexall', 'downloaded']) {
    assert.ok(typeof emptyHint(s) === 'string' && emptyHint(s).length > 0, s);
  }
  // для 'folder' подсказка формируется на экране (emptyHint('folder') === '')
  assert.equal(emptyHint('folder'), '');
});
