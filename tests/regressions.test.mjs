import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';

import {
  WAVE_SIZE,
  makeShuffledOrder,
  orderKey,
  sampleWave,
  shuffleInPlace,
} from '../hooks/usePlayer.js?test-exports=WAVE_SIZE,makeShuffledOrder,orderKey,sampleWave,shuffleInPlace';

const APP_URL = ['../App.jsx', '../App.js']
  .map((p) => new URL(p, import.meta.url))
  .find((u) => fs.existsSync(u));
if (!APP_URL) throw new Error('Не найден App.jsx/App.js');
const APP = fs.readFileSync(APP_URL, 'utf8');
const PLAYER = fs.readFileSync(new URL('../hooks/usePlayer.js', import.meta.url), 'utf8');

const makeTracks = (n) =>
  Array.from({ length: n }, (_, i) => [String(100 + i), `Артист ${i}`, `Трек ${i}`, 120 + i, i + 1]);

test('shuffleInPlace: перестановка без потерь и дублей, мутирует исходный массив', () => {
  const list = makeTracks(30);
  const ids = list.map((t) => t[0]);
  const out = shuffleInPlace(list);
  assert.equal(out, list, 'возвращает тот же массив');
  assert.deepEqual(out.map((t) => t[0]).sort(), ids.slice().sort());
  assert.equal(new Set(out.map((t) => t[0])).size, ids.length);
});

test('shuffleInPlace: пустой массив и один элемент не ломаются', () => {
  assert.deepEqual(shuffleInPlace([]), []);
  assert.deepEqual(shuffleInPlace([['1', 'A', 'B', 1, 1]]), [['1', 'A', 'B', 1, 1]]);
});

test('orderKey: ключ порядка по id треков', () => {
  const list = makeTracks(3);
  assert.equal(orderKey(list), list.map((t) => t[0]).join('|'));
  assert.equal(orderKey(null), '');
});

test('makeShuffledOrder: не меняет исходный список и сохраняет все треки', () => {
  const list = makeTracks(15);
  const before = orderKey(list);
  const out = makeShuffledOrder(list);
  assert.notEqual(out, list, 'возвращает копию');
  assert.equal(orderKey(list), before, 'исходный порядок не изменён');
  assert.equal(out.length, list.length);
  assert.deepEqual(out.map((t) => t[0]).sort(), list.map((t) => t[0]).sort());
});

test('makeShuffledOrder: keepFirst ставит текущий трек первым', () => {
  const list = makeTracks(12);
  const cur = list[7][0];
  for (let i = 0; i < 10; i++) {
    const out = makeShuffledOrder(list, { keepFirst: cur });
    assert.equal(out[0][0], cur);
    assert.deepEqual(out.map((t) => t[0]).sort(), list.map((t) => t[0]).sort());
  }
});

test('makeShuffledOrder: avoidFirst не ставит прошлый первый трек на первое место', () => {
  const list = makeTracks(12);
  const avoid = list[0][0];
  for (let i = 0; i < 15; i++) {
    const out = makeShuffledOrder(list, { avoidFirst: avoid });
    assert.notEqual(out[0][0], avoid);
  }
});

test('makeShuffledOrder: prev не даёт повторить прежний порядок (при списке > 1)', () => {
  const list = makeTracks(12);
  const prev = list.slice();
  for (let i = 0; i < 10; i++) {
    const out = makeShuffledOrder(list, { prev });
    assert.notDeepEqual(out.map((t) => t[0]), prev.map((t) => t[0]));
  }
});

test('makeShuffledOrder: короткий и пустой список не ломаются', () => {
  assert.deepEqual(makeShuffledOrder([]), []);
  assert.deepEqual(makeShuffledOrder([['1', 'A', 'B', 1, 1]]).map((t) => t[0]), ['1']);
  const one = [['1', 'A', 'B', 1, 1]];
  assert.deepEqual(makeShuffledOrder(one, { keepFirst: '1', prev: one })[0][0], '1');
});

test('sampleWave: не больше WAVE_SIZE=20 уникальных треков и seed первым', () => {
  assert.equal(WAVE_SIZE, 20);
  const list = makeTracks(100);
  const seed = list[42][0];
  for (let i = 0; i < 5; i++) {
    const wave = sampleWave(list, seed);
    assert.equal(wave.length, 20);
    assert.equal(new Set(wave.map((t) => t[0])).size, 20);
    assert.equal(wave[0][0], seed);
    const pool = new Set(list.map((t) => t[0]));
    for (const t of wave) assert.ok(pool.has(t[0]));
  }
});

test('sampleWave: короткий список возвращается целиком, seed первым', () => {
  const list = makeTracks(5);
  const seed = list[3][0];
  const wave = sampleWave(list, seed);
  assert.equal(wave.length, 5);
  assert.equal(wave[0][0], seed);
  assert.deepEqual(wave.map((t) => t[0]).sort(), list.map((t) => t[0]).sort());
  assert.equal(sampleWave(list, null).length, 5);
});

test('App.jsx: экран восстанавливается из localStorage (LAST_KEY + {screen, artist, folderId})', () => {
  assert.match(APP, /const LAST_KEY = 'bez-cenzury\.screen\.v1';/);
  assert.match(APP, /localStorage\.getItem\(LAST_KEY\)/);
  assert.match(APP, /localStorage\.setItem\(LAST_KEY, JSON\.stringify\(\{ screen, artist, folderId \}\)\)/);
  assert.match(APP, /const fallback = \{ screen: 'home', artist: null, folderId: null \};/);
  assert.match(APP, /raw\.screen === 'artist' && !artist/);
  assert.match(APP, /raw\.screen === 'folder' && !folderId/);
});

test('App.jsx: ссылка #t=<id> открывает трек через lib.byId', () => {
  assert.match(APP, /\/\^#t=\(\\d\+\)\//);
  assert.match(APP, /lib\.byId\.get\(m\[1\]\)/);
  assert.match(APP, /history\.replaceState\(null, '', window\.location\.pathname \+ window\.location\.search\)/);
});

test('App.jsx: локальные треки попадают в byId и unique', () => {
  assert.match(APP, /const map = new Map\(library\.byId\);/);
  assert.match(APP, /for \(const t of local\) map\.set\(t\[0\], t\);/);
  assert.match(APP, /return \{ \.\.\.library, unique, byId: map, allArtists \};/);
});

test('App.jsx: «Что нового» фильтруется по lib.byId', () => {
  assert.match(APP, /\.filter\(\(id\)\s*=>\s*lib\.byId\.has\(String\(id\)\)\)/);
});

test('usePlayer: Media Session обновляется в onPlaying и сбрасывает seekbackward/seekforward', () => {
  assert.match(PLAYER, /bind\('seekbackward', null\);/);
  assert.match(PLAYER, /bind\('seekforward', null\);/);
  const onPlaying = PLAYER.match(/const\s+onPlaying\s*=\s*\(\)\s*=>\s*\{[\s\S]*?\n\s*\};/);
  assert.ok(onPlaying, 'найден обработчик onPlaying');
  assert.match(onPlaying[0], /registerMediaActions\(\);/);
  const calls = PLAYER.match(/registerMediaActions\(\);/g) || [];
  assert.equal(calls.length, 1, 'registerMediaActions вызывается только из onPlaying');
});

test('usePlayer: метаданные обновляются при смене now и событии cover', () => {
  assert.match(PLAYER, /setTrackMetadata\(now\);/);
  assert.match(PLAYER, /window\.addEventListener\('cover', update\)/);
  assert.match(PLAYER, /window\.removeEventListener\('cover', update\)/);
});

test('usePlayer: источник на старте сбрасывается и выставляется после a.src', () => {
  assert.match(PLAYER, /const startTrack = async \(t\) => \{[\s\S]*?activeSrcRef\.current = null;/);
  assert.match(PLAYER, /a\.src = url;\s*\n\s*activeSrcRef\.current = a\.src;/);
  assert.match(PLAYER, /const isCurrent = \(\) => !!activeSrcRef\.current && a\.src === activeSrcRef\.current;/);
});

test('usePlayer: длительность M4A читается точной (fractional) из mvhd, есть защита от 2x WebKit', () => {
  assert.match(PLAYER, /mp4DurationFrom\(new Uint8Array\([^)]*\), true\)/);
  assert.match(PLAYER, /blob\.size > 262144/);
  assert.match(PLAYER, /const tail = await blob\.slice\(Math\.max\(0, blob\.size - 262144\)\)\.arrayBuffer\(\);/);
  assert.match(PLAYER, /if \(meta > 0 && d > meta \* 1\.5\)/);
});

test('usePlayer: аудио-URL создаётся через typedBlob (обход iOS octet-stream)', () => {
  assert.match(PLAYER, /URL\.createObjectURL\(await typedBlob\(blob\)\)/);
});
