import test from 'node:test';
import assert from 'node:assert/strict';
import { audioUrl, loadOverrides, overrideUrl, parseId3, mp4DurationFrom } from '../meta.js';
import { looksMp4, estimateDuration } from '../meta.js?test-exports=looksMp4,estimateDuration';

const enc = (s) => new TextEncoder().encode(s);
const synchsafeBytes = (n) => [(n >> 21) & 0x7f, (n >> 14) & 0x7f, (n >> 7) & 0x7f, n & 0x7f];
const be32bytes = (n) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];

function id3(frames, major = 3) {
  const parts = [];
  for (const [id, text] of frames) {
    const body = [3, ...enc(text)];
    const size = major >= 4 ? synchsafeBytes(body.length) : be32bytes(body.length);
    parts.push(...enc(id), ...size, 0, 0, ...body);
  }
  const body = Uint8Array.from(parts);
  const size = synchsafeBytes(body.length);
  const head = Uint8Array.from([0x49, 0x44, 0x33, major, 0, 0, ...size]);
  const out = new Uint8Array(head.length + body.length);
  out.set(head);
  out.set(body, head.length);
  return out;
}

test('audioUrl: raw/mirror/готовая ссылка без override', () => {
  assert.equal(overrideUrl('999999999'), '');
  assert.equal(overrideUrl('nonexistent'), '');
  const raw = audioUrl('123', 5, false);
  assert.equal(raw, 'https://raw.githubusercontent.com/fcensor-data/FkCensorData_05/main/tracks/123');
  const mirror = audioUrl('123', 5, true);
  assert.equal(mirror, 'https://cdn.jsdelivr.net/gh/fcensor-data/FkCensorData_05@main/tracks/123');
  assert.equal(audioUrl('123', 10, false), 'https://raw.githubusercontent.com/fcensor-data/FkCensorData_10/main/tracks/123');
  const direct = 'https://example.com/a.mp3';
  assert.equal(audioUrl('123', direct, false), direct);
  assert.equal(audioUrl('123', direct, true), direct);
});

test('loadOverrides + overrideUrl + audioUrl: override важнее репозитория и зеркала', async () => {
  const realFetch = globalThis.fetch;
  let called = null;
  globalThis.fetch = async (url, opts) => {
    called = [String(url), opts];
    return { ok: true, json: async () => ({ '56554042': './media-override/56554042.m4a?v=2' }) };
  };
  try {
    await loadOverrides();
    await loadOverrides(); // повторный вызов не делает второй fetch
    assert.equal(called[0], './overrides.json');
    assert.equal(called[1].cache, 'no-store');
    assert.equal(overrideUrl('56554042'), './media-override/56554042.m4a?v=2');
    assert.equal(overrideUrl(56554042), './media-override/56554042.m4a?v=2');
    assert.equal(audioUrl('56554042', 99, false), './media-override/56554042.m4a?v=2');
    assert.equal(audioUrl('56554042', 99, true), './media-override/56554042.m4a?v=2');
    assert.equal(audioUrl('1', 1, false), 'https://raw.githubusercontent.com/fcensor-data/FkCensorData_01/main/tracks/1');
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('loadOverrides: ошибка сети не роняет приложение', async () => {
  // отдельный экземпляр модуля со своим состоянием OVERRIDES/overridesPromise
  const m = await import('../meta.js?case=err');
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => { throw new Error('offline'); };
  try {
    await m.loadOverrides();
    assert.equal(m.overrideUrl('56554042'), '');
    assert.ok(m.audioUrl('1', 1, false).includes('raw.githubusercontent.com'));
  } finally {
    globalThis.fetch = realFetch;
  }
});

test('parseId3: заголовок, TIT2/TPE1/TALB/TLEN, тег v3 и v4, мусор', () => {
  assert.equal(parseId3(null), null);
  assert.equal(parseId3(new Uint8Array(5)), null);
  assert.equal(parseId3(enc('not id3 data')), null);
  const bytes = id3([
    ['TIT2', 'Сансара'],
    ['TPE1', 'Баста/Scriptonite'],
    ['TALB', 'Альбом'],
    ['TLEN', '183000'],
  ]);
  const tag = parseId3(bytes);
  assert.equal(tag.title, 'Сансара');
  assert.equal(tag.artist, 'Баста, Scriptonite');
  assert.equal(tag.album, 'Альбом');
  assert.equal(tag.duration, 183);
  assert.equal(tag.tagEnd, bytes.length);
  // v4: размер фрейма synchsafe
  const v4 = id3([['TIT2', 'Привет']], 4);
  assert.equal(parseId3(v4).title, 'Привет');
  // битый/нулевой размер фрейма не зацикливает разбор
  const broken = id3([['TIT2', 'Ок']]);
  broken[14] = broken[15] = broken[16] = broken[17] = 0;
  const b = parseId3(broken);
  assert.equal(b.title, '');
  assert.equal(b.tagEnd, broken.length);
});

function atom(version, timescale, duration) {
  const len = version ? 96 : 64;
  const b = new Uint8Array(len);
  b.set(be32bytes(len), 0);
  b.set(enc('moov'), 4);
  b.set(be32bytes(32), 8);
  b.set(enc('mvhd'), 12);
  b[16] = version;
  if (version === 1) {
    b.set(be32bytes(timescale), 36);
    const hi = Math.floor(duration / 2 ** 32), lo = duration >>> 0;
    b.set(be32bytes(hi), 40);
    b.set(be32bytes(lo), 44);
  } else {
    b.set(be32bytes(timescale), 28);
    b.set(be32bytes(duration), 32);
  }
  return b;
}

test('mp4DurationFrom: mvhd v0/v1, exact, sentinel 0xffffffff, нет moov', () => {
  assert.equal(mp4DurationFrom(atom(0, 1000, 123456)), 123);
  assert.equal(mp4DurationFrom(atom(0, 1000, 123456), true), 123.456);
  assert.equal(mp4DurationFrom(atom(1, 44100, 44100 * 120), true), 120);
  assert.equal(mp4DurationFrom(atom(0, 0, 1000)), 0);
  assert.equal(mp4DurationFrom(atom(0, 1000, 0)), 0);
  assert.equal(mp4DurationFrom(atom(0, 1000, 0xffffffff)), 0);
  assert.equal(mp4DurationFrom(new Uint8Array(16)), 0);
  // обрезанный mvhd v0/v1
  assert.equal(mp4DurationFrom(atom(0, 1000, 1000).subarray(0, 34)), 0);
  assert.equal(mp4DurationFrom(atom(1, 1000, 1000).subarray(0, 47)), 0);
  // хвост файла с moov в конце
  const tail = new Uint8Array(64);
  tail.set(atom(0, 1000, 5000));
  assert.equal(mp4DurationFrom(tail.subarray(0, 0)), 0);
  const big = new Uint8Array(1000);
  big.set(enc('ftyp'), 4); // не mvhd, moov позже
  big.set(enc('zzzz'), 64);
  assert.equal(mp4DurationFrom(big), 0);
});

test('looksMp4: известные атомы и слишком короткие массивы', () => {
  assert.equal(looksMp4(null), false);
  assert.equal(looksMp4(new Uint8Array(11)), false);
  for (const atomName of ['ftyp', 'styp', 'moov', 'moof', 'free', 'mdat']) {
    const b = new Uint8Array(16);
    b.set(enc(atomName), 4);
    assert.equal(looksMp4(b), true, atomName);
  }
  const mp3 = new Uint8Array(16);
  mp3.set(enc('ID3'), 0);
  assert.equal(looksMp4(mp3), false);
});

test('estimateDuration: два согласованных MPEG-кадра подряд, без total — 0', () => {
  // MPEG1 Layer III 128 kbps 44100 Hz: 0xFF 0xFB 0x90 0x00, frameLen = 144*128000/44100 = 417
  const frame = new Uint8Array(417);
  frame[0] = 0xff; frame[1] = 0xfb; frame[2] = 0x90; frame[3] = 0x00;
  const bytes = new Uint8Array(417 * 2);
  bytes.set(frame, 0);
  bytes.set(frame, 417);
  assert.equal(estimateDuration(bytes, 0, 1600000), 100);
  assert.equal(estimateDuration(bytes, 0, 0), 0);
  // одиночный кадр без второго — 0
  const one = new Uint8Array(417);
  assert.equal(estimateDuration(one, 0, 100000), 0);
  // пустые данные
  assert.equal(estimateDuration(new Uint8Array(0), 0, 1000), 0);
});
