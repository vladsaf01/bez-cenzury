import test from 'node:test';
import assert from 'node:assert/strict';
import { copyText, shareFile, shareLink, trackLink } from '../share.js';

function installDomEnv() {
  const realNav = globalThis.navigator;
  const realDoc = globalThis.document;
  const realFetch = globalThis.fetch;
  const realURL = URL.createObjectURL;
  const realRevoke = URL.revokeObjectURL;
  const realSetTimeout = globalThis.setTimeout;
  const env = {
    nav: {},
    anchors: [],
    removed: 0,
    textareas: [],
    clicks: [],
    revoked: [],
    copied: [],
    execResult: true,
    clipboardOk: true,
    clipboardFail: false,
  };
  const body = {
    appendChild(el) { if (el.tagName === 'A') env.anchors.push(el); },
    removeChild(_el) {},
  };
  globalThis.document = {
    body,
    createElement(tag) {
      if (tag === 'textarea') {
        const ta = {
          tagName: 'TEXTAREA', value: '', style: {},
          select() { env.copied.push(this.value); },
        };
        env.textareas.push(ta);
        return ta;
      }
      const a = { tagName: 'A', href: '', download: '', click() { env.clicks.push(this.download); }, remove() { env.removed += 1; } };
      env.anchors.push(a);
      return a;
    },
    execCommand(cmd) { return cmd === 'copy' ? env.execResult : false; },
  };
  globalThis.setTimeout = (fn, ms) => {
    if (ms >= 5000) { fn(); return 0; }
    return realSetTimeout(fn, ms);
  };
  URL.createObjectURL = () => 'blob:share';
  URL.revokeObjectURL = (u) => env.revoked.push(u);
  env.setNav = (nav) => {
    Object.defineProperty(globalThis, 'navigator', { value: nav, configurable: true, writable: true });
  };
  env.restore = () => {
    Object.defineProperty(globalThis, 'navigator', { value: realNav, configurable: true, writable: true });
    if (realDoc === undefined) delete globalThis.document; else globalThis.document = realDoc;
    globalThis.fetch = realFetch;
    URL.createObjectURL = realURL;
    URL.revokeObjectURL = realRevoke;
    globalThis.setTimeout = realSetTimeout;
  };
  return env;
}

test('trackLink: ссылка открывает трек через #t=', () => {
  assert.equal(trackLink('1234567'), 'https://vladsaf01.github.io/bez-cenzury/#t=1234567');
});

test('copyText: через clipboard, иначе через textarea+execCommand', async () => {
  const env = installDomEnv();
  try {
    let written = null;
    env.setNav({ clipboard: { writeText: async (t) => { written = t; } } });
    assert.equal(await copyText('abc'), true);
    assert.equal(written, 'abc');

    env.setNav({ clipboard: { writeText: async () => { throw new Error('denied'); } } });
    assert.equal(await copyText('xyz'), true);
    assert.equal(env.copied.at(-1), 'xyz');

    env.setNav({});
    env.execResult = false;
    assert.equal(await copyText('no'), false);

    globalThis.document.createElement = () => { throw new Error('no dom'); };
    assert.equal(await copyText('boom'), false);
  } finally {
    env.restore();
  }
});

test('shareLink: системный шит, отмена и запасное копирование', async () => {
  const env = installDomEnv();
  try {
    const calls = [];
    env.setNav({ share: async (data) => { calls.push(data); } });
    const r = await shareLink(['123', 'Баста', 'Сансара', 180, 1]);
    assert.equal(r, 'share');
    assert.equal(calls[0].url, 'https://vladsaf01.github.io/bez-cenzury/#t=123');
    assert.equal(calls[0].title, 'Баста — Сансара');
    assert.equal(calls[0].text, 'Баста — Сансара');

    env.setNav({ share: async () => { const e = new Error('x'); e.name = 'AbortError'; throw e; } });
    assert.equal(await shareLink(['123', 'A', 'B', 1, 1]), 'cancel');

    env.setNav({ clipboard: { writeText: async () => {} } });
    assert.equal(await shareLink(['123', 'A', 'B', 1, 1]), 'copy');

    env.setNav({});
    env.execResult = false;
    assert.equal(await shareLink(['123', 'A', 'B', 1, 1]), 'fail');
  } finally {
    env.restore();
  }
});

test('shareFile: локальный трек читается из ./media/, запускается share или download', async () => {
  const env = installDomEnv();
  try {
    globalThis.fetch = async (url) => {
      assert.equal(String(url), './media/121668528.m4a');
      return { ok: true, blob: async () => new Blob([Uint8Array.from([1, 2, 3])], { type: 'audio/mp4' }) };
    };
    const shared = [];
    env.setNav({
      share: async (data) => { shared.push(data); },
      canShare: () => true,
    });
    const local = ['121668528', 'Артист', 'Трек', 180, -2, '121668528.m4a'];
    assert.equal(await shareFile(local), 'share');
    assert.equal(shared[0].files[0].name, '121668528.m4a');
    assert.equal(shared[0].files[0].type, 'audio/mp4');

    // Без canShare — запасное сохранение в «Файлы»
    env.setNav({});
    assert.equal(await shareFile(local), 'download');
    assert.equal(env.clicks.at(-1), '121668528.m4a');
    assert.ok(env.anchors.some((a) => a.href === 'blob:share' && a.download === '121668528.m4a'));

    // mp3-имя без типа
    globalThis.fetch = async () => ({ ok: true, blob: async () => new Blob([Uint8Array.from([1, 2])], { type: '' }) });
    assert.equal(await shareFile(['9', 'A', 'B', 1, -2, '9.mp3']), 'download');
    assert.equal(env.clicks.at(-1), '9.mp3');

    // Пустой файл или ошибка загрузки — fail
    globalThis.fetch = async () => ({ ok: true, blob: async () => new Blob([]) });
    assert.equal(await shareFile(local), 'fail');
    globalThis.fetch = async () => ({ ok: false });
    assert.equal(await shareFile(local), 'fail');
  } finally {
    env.restore();
  }
});
