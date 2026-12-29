import test from 'node:test';
import assert from 'node:assert/strict';
import { parseReadme, fetchReadmeMeta, fetchStorageMap } from '../base.js';

const README_SAMPLE = `
# FkCensorData

- [Привычка (feat. Andy Panda, 104)](https://music.yandex.ru/track/43055539) — [Скриптонит](https://music.yandex.ru/artist/1), [Andy Panda](https://music.yandex.ru/artist/2)
- [Сансара](https://music.yandex.ru/track/27330022) — [Баста](https://music.yandex.ru/artist/3)
- [Без исполнителя](https://music.yandex.ru/track/111111)
- [Нет названия]() — [Артист](https://music.yandex.ru/artist/4)
- [Дубль](https://music.yandex.ru/track/27330023) — [Баста](https://music.yandex.ru/artist/3), [Баста](https://music.yandex.ru/artist/3)
- [A &amp; B &lt;3&gt;](https://music.yandex.ru/track/555555) — [X &quot;Y&quot;](https://music.yandex.ru/artist/5)
`;

test('parseReadme: достаёт название и исполнителей, дедуплицирует, пропускает неполные', () => {
  const meta = parseReadme(README_SAMPLE);
  assert.equal(meta.get('43055539').title, 'Привычка (feat. Andy Panda, 104)');
  assert.equal(meta.get('43055539').artist, 'Скриптонит, Andy Panda');
  assert.equal(meta.get('27330022').title, 'Сансара');
  assert.equal(meta.get('27330022').artist, 'Баста');
  assert.equal(meta.get('27330023').artist, 'Баста', 'повтор исполнителя в строке убирается');
  assert.equal(meta.has('111111'), false, 'без артиста не берём');
  assert.equal(meta.has('222222'), false);
  assert.equal(meta.get('555555').title, 'A & B <3>', 'HTML-сущности раскрыты');
  assert.equal(meta.get('555555').artist, 'X "Y"');
});

test('parseReadme: устойчивость к пустому и мусорному вводу', () => {
  assert.equal(parseReadme('').size, 0);
  assert.equal(parseReadme(null).size, 0);
  assert.equal(parseReadme(undefined).size, 0);
  assert.equal(parseReadme('просто текст\nбез ссылок').size, 0);
  assert.equal(parseReadme('[Т](https://music.yandex.ru/track/123456)')[0], undefined);
  assert.equal(parseReadme('[Т](https://music.yandex.ru/track/123456)').has('123456'), false);
});

test('parseReadme: ссылка на трек и артисты в одном формате, что и раньше', () => {
  // Если сообщество добавит исполнителей только в списке артистов, строка
  // без ссылки на артиста не даст подписи — лучше пусто, чем «Трек <id>».
  const meta = parseReadme('- [Название](https://music.yandex.ru/track/777777)');
  assert.equal(meta.has('777777'), false);
});

function withFetch(impl, fn) {
  const old = globalThis.fetch;
  globalThis.fetch = impl;
  return Promise.resolve()
    .then(fn)
    .finally(() => {
      globalThis.fetch = old;
    });
}

test('fetchReadmeMeta: ошибка сети или HTTP → пустая карта, не исключение', async () => {
  await withFetch(async () => ({ ok: false, status: 500 }), async () => {
    const m = await fetchReadmeMeta();
    assert.equal(m.size, 0);
  });
  await withFetch(async () => { throw new Error('network'); }, async () => {
    const m = await fetchReadmeMeta();
    assert.equal(m.size, 0);
  });
  await withFetch(async () => ({ ok: true, text: async () => README_SAMPLE }), async () => {
    const m = await fetchReadmeMeta();
    assert.equal(m.get('43055539').artist, 'Скриптонит, Andy Panda');
  });
});

const LIST_OK = {
  sources: [
    {
      tracksStorages: [
        { trackIds: ['43055539', { id: 27330022 }, '46965245'] },
        { trackIds: ['555555'] },
      ],
      tracks: {
        '43055539': { title: 'Привычка', artists: [{ name: 'Скриптонит' }, { name: 'Andy Panda' }] },
        '27330022': { title: 'Сансара', artists: [{ name: 'Баста' }] },
        '555555': { title: 'A & B', artists: [] },
        '666666': { title: '' },
      },
    },
  ],
};

test('fetchStorageMap: карта id→репозиторий (с 1), подписи и README', async () => {
  await withFetch(async (url) => {
    if (String(url).includes('list_v2')) return { ok: true, status: 200, json: async () => LIST_OK };
    return { ok: true, status: 200, text: async () => README_SAMPLE };
  }, async () => {
    const { map, info, readme } = await fetchStorageMap();
    assert.equal(map.get('43055539'), 1);
    assert.equal(map.get('27330022'), 1, 'числовой id приводится к строке');
    assert.equal(map.get('555555'), 2);
    assert.equal(map.has('666666'), false);
    assert.equal(info.get('43055539').title, 'Привычка');
    assert.equal(info.get('43055539').artist, 'Скриптонит, Andy Panda');
    assert.equal(info.get('27330022').artist, 'Баста');
    assert.equal(info.get('555555').artist, '');
    assert.equal(info.has('666666'), false, 'запись без названия и артиста не попадает');
    assert.equal(readme.get('43055539').title, 'Привычка (feat. Andy Panda, 104)');
  });
});

test('fetchStorageMap: HTTP-ошибка и изменившийся формат дают понятную ошибку', async () => {
  await withFetch(async (url) => {
    if (String(url).includes('list_v2')) return { ok: false, status: 404 };
    return { ok: true, status: 200, text: async () => '' };
  }, async () => {
    await assert.rejects(fetchStorageMap(), /HTTP 404/);
  });
  await withFetch(async (url) => {
    if (String(url).includes('list_v2')) return { ok: true, json: async () => ({ sources: [] }) };
    return { ok: true, text: async () => '' };
  }, async () => {
    await assert.rejects(fetchStorageMap(), /формат списка изменился/);
  });
  await withFetch(async (url) => {
    if (String(url).includes('list_v2')) return { ok: true, json: async () => ({}) };
    return { ok: true, text: async () => '' };
  }, async () => {
    await assert.rejects(fetchStorageMap(), /формат списка изменился/);
  });
});

test('fetchStorageMap: повтор id в разных хранилищах берёт первое', async () => {
  const data = {
    sources: [
      {
        tracksStorages: [
          { trackIds: [] },
          { trackIds: ['43055539'] },
          { trackIds: ['43055539'] },
        ],
        tracks: {},
      },
    ],
  };
  await withFetch(async (url) => {
    if (String(url).includes('list_v2')) return { ok: true, json: async () => data };
    return { ok: true, text: async () => '' };
  }, async () => {
    const { map } = await fetchStorageMap();
    assert.equal(map.get('43055539'), 2);
  });
});
