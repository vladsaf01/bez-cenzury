import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { SEED_IDS, YANDEX_IDS, YANDEX_ALL } from '../data.js';
import { mp4DurationFrom } from '../meta.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const readJson = (name) => JSON.parse(fs.readFileSync(path.join(ROOT, name), 'utf8'));
// В веб-выкладке JSON-модули собираются в *.data.js, а старые *.json могут оставаться.
// Проверяем тот файл, который реально использует приложение в этой раскладке.
const readData = async (name) => {
  const modulePath = path.join(ROOT, `${name}.data.js`);
  if (fs.existsSync(modulePath)) {
    const mod = await import(pathToFileURL(modulePath).href);
    return mod.default;
  }
  return readJson(`${name}.json`);
};
const isNonEmptyString = (v) => typeof v === 'string' && v.trim().length > 0;
const numericId = (id) => typeof id === 'string' && /^\d+$/.test(id);
const trackId = (id) => typeof id === 'string' && /^[A-Za-z0-9_-]+$/.test(id);

test('index: 2987 треков корректной схемы и без дублей id', async () => {
  const data = await readData('index');
  assert.equal(data.v, 1);
  assert.ok(Array.isArray(data.t));
  assert.equal(data.t.length, 2987);
  const ids = new Set();
  for (const t of data.t) {
    assert.ok(Array.isArray(t) && t.length === 5, `трек из 5 полей: ${JSON.stringify(t)}`);
    assert.ok(numericId(t[0]), `id числовой строкой: ${t[0]}`);
    assert.ok(!ids.has(t[0]), `дубль id ${t[0]}`);
    ids.add(t[0]);
    assert.ok(isNonEmptyString(t[1]) && isNonEmptyString(t[2]), `подписи не пустые: ${t[0]}`);
    assert.ok(Number.isFinite(t[3]) && t[3] >= 0, `длительность ≥ 0: ${t[0]}`);
    assert.ok(Number.isInteger(t[4]) && t[4] > 0, `репозиторий числом: ${t[0]}`);
  }
});

test('index: длительности треков W144 не откатились (40498604=146, 49336734=215)', async () => {
  const data = await readData('index');
  const byId = new Map(data.t.map((t) => [t[0], t]));
  assert.equal(byId.get('40498604')?.[3], 146, 'GONE.Fludd — ЗНАЕШЬ МЕНЯ');
  assert.equal(byId.get('49336734')?.[3], 215, 'Крематорий — 2001 год');
});

test('extra: 69 треков, уникальные id и repo числом или URL', async () => {
  const data = await readData('extra');
  assert.ok(Array.isArray(data));
  assert.equal(data.length, 69);
  const ids = new Set();
  for (const t of data) {
    assert.ok(Array.isArray(t) && t.length === 5, `трек из 5 полей: ${JSON.stringify(t)}`);
    assert.ok(trackId(t[0]), `id непустой строкой: ${t[0]}`);
    assert.ok(!ids.has(t[0]), `дубль id ${t[0]}`);
    ids.add(t[0]);
    assert.ok(isNonEmptyString(t[1]) && isNonEmptyString(t[2]), `подписи не пустые: ${t[0]}`);
    assert.ok(Number.isFinite(t[3]) && t[3] > 0, `длительность > 0: ${t[0]}`);
    const repoOk = (Number.isInteger(t[4]) && t[4] > 0) ||
      (typeof t[4] === 'string' && /^https:\/\//.test(t[4]));
    assert.ok(repoOk, `repo числом или https-URL: ${t[0]}`);
  }
});

test('media.json: локальные треки существуют в media/ и не содержат .part', () => {
  const data = readJson('media.json');
  assert.equal(data.v, 1);
  assert.ok(Array.isArray(data.t));
  assert.equal(data.t.length, 19);
  const ids = new Set();
  const files = fs.readdirSync(path.join(ROOT, 'media'));
  for (const t of data.t) {
    assert.ok(Array.isArray(t) && t.length === 6, `локальный трек из 6 полей: ${JSON.stringify(t)}`);
    assert.ok(isNonEmptyString(t[0]) && isNonEmptyString(t[1]) && isNonEmptyString(t[2]));
    assert.ok(!ids.has(t[0]), `дубль id ${t[0]}`);
    ids.add(t[0]);
    assert.ok(Number.isFinite(t[3]) && t[3] > 0, `длительность > 0: ${t[0]}`);
    assert.equal(t[4], -2, 'признак локального файла');
    assert.equal(t[5], `${t[0]}.m4a`, 'имя файла по id');
    assert.ok(!/\.part$/i.test(t[5]), 'битый .part не должен попадать в данные');
    const file = path.join(ROOT, 'media', t[5]);
    assert.ok(fs.existsSync(file), `файл media/${t[5]} существует`);
    assert.ok(fs.statSync(file).size > 0, `файл media/${t[5]} не пуст`);
    assert.ok(files.includes(t[5]), 'файл есть в каталоге media');
  }
  assert.ok(!files.some((f) => /\.m4a\.part$/i.test(f) && data.t.some((t) => t[5] === f)), '.part не указан в media.json');
});

test('overrides.json: файл override есть, это цельный MP4 с moov/mvhd и версией ?v=', async () => {
  const overrides = readJson('overrides.json');
  assert.ok(overrides && typeof overrides === 'object' && !Array.isArray(overrides));
  const entries = Object.entries(overrides);
  assert.ok(entries.length > 0);
  for (const [id, url] of entries) {
    assert.ok(numericId(id), `id override: ${id}`);
    assert.ok(typeof url === 'string', `url override: ${id}`);
    assert.ok(url.startsWith('./media-override/'), `override из media-override: ${url}`);
    assert.match(url, /\?v=\d+/, `override с версией для сброса кэша: ${url}`);
    const rel = url.replace(/^\.\//, '').replace(/\?.*$/, '');
    const file = path.join(ROOT, rel);
    assert.ok(fs.existsSync(file), `файл override ${rel} существует`);
    const bytes = new Uint8Array(fs.readFileSync(file));
    assert.ok(bytes.length > 1024, 'override не пуст');
    assert.equal(Buffer.from(bytes.subarray(4, 8)).toString('ascii'), 'ftyp', 'MP4 начинается с ftyp');
    const text = Buffer.from(bytes).toString('latin1');
    assert.ok(text.includes('mvhd'), 'есть mvhd (не обрезанный файл)');
    assert.ok(!text.includes('moof'), 'не fragmented MP4 (иначе длительность дробная)');
    const dur = mp4DurationFrom(bytes, true);
    assert.ok(dur > 0 && dur < 600, `длительность override правдоподобна: ${dur}`);
  }
});

test('seed и yandex: версия 2, уникальные id, структура', async () => {
  const seed = await readData('seed');
  assert.equal(seed.v, 2);
  assert.ok(seed.likes && Number.isInteger(seed.likes.total) && Number.isInteger(seed.likes.added));
  assert.ok(seed.my2026 && Number.isInteger(seed.my2026.total) && Number.isInteger(seed.my2026.added));
  assert.ok(Array.isArray(seed.ids));
  assert.equal(seed.ids.length, 137);
  assert.equal(new Set(seed.ids).size, seed.ids.length, 'seed ids уникальны');
  for (const id of seed.ids) assert.ok(numericId(id), `seed id: ${id}`);

  const yandex = await readData('yandex');
  assert.equal(yandex.v, 2);
  assert.ok(Array.isArray(yandex.t));
  assert.equal(yandex.t.length, 1910);
  const ids = new Set();
  for (const t of yandex.t) {
    assert.ok(Array.isArray(t) && t.length === 4, `строка Яндекса из 4 полей: ${JSON.stringify(t)}`);
    assert.ok(numericId(t[0]), `id Яндекса: ${t[0]}`);
    assert.ok(!ids.has(t[0]), `дубль id Яндекса ${t[0]}`);
    ids.add(t[0]);
    if (t[0] === '52140954') {
      // известная пустая заглушка в выгрузке Яндекса: id есть, подписи пустые, длительность 0
      assert.equal(t[3], 0);
      continue;
    }
    assert.ok(isNonEmptyString(t[1]) && isNonEmptyString(t[2]), `подписи строки ${t[0]}`);
    assert.ok(Number.isFinite(t[3]) && t[3] >= 0, `длительность строки ${t[0]}`);
  }
});

test('data.js: SEED_IDS/YANDEX_IDS/YANDEX_ALL согласованы с seed и yandex', async () => {
  const seed = await readData('seed');
  const yandex = await readData('yandex');
  assert.deepEqual(SEED_IDS, seed.ids.map(String));
  assert.equal(SEED_IDS.length, 137);
  assert.ok(YANDEX_IDS instanceof Set);
  assert.equal(YANDEX_IDS.size, SEED_IDS.length);
  for (const id of SEED_IDS) assert.ok(YANDEX_IDS.has(id), `YANDEX_IDS содержит ${id}`);
  assert.deepEqual(YANDEX_ALL, yandex.t, 'YANDEX_ALL совпадает с yandex.t');
  assert.equal(YANDEX_ALL.length, 1910);
});

test('app.json: манифест мини-аппа заполнен на ru и en', { skip: !fs.existsSync(path.join(ROOT, 'app.json')) && 'app.json не входит в веб-выкладку' }, () => {
  const app = readJson('app.json');
  assert.ok(isNonEmptyString(app.name?.ru) && isNonEmptyString(app.name?.en));
  assert.ok(isNonEmptyString(app.icon));
  assert.match(app.color, /^#[0-9A-Fa-f]{6}$/);
  assert.ok(isNonEmptyString(app.sdk));
  assert.ok(isNonEmptyString(app.description?.ru) && isNonEmptyString(app.description?.en));
});
