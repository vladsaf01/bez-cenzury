// Один трек: проверка файла, скачивание с зеркалом и обложка из тегов.
import { cacheApi } from '../store.js';
import { audioUrl, extractCover } from '../meta.js';
import { hasCover, rememberCover } from '../cover.js';

// Файл проверяем на отдельном плеере, пока он никуда не вставлен: ошибка
// такого элемента не всплывает до window и не считается сбоем приложения.
export function playable(blob) {
  return new Promise((resolve) => {
    if (!blob || !blob.size) {
      resolve(false);
      return;
    }
    let url = '';
    try {
      url = URL.createObjectURL(blob);
    } catch (e) {
      resolve(false);
      return;
    }
    const probe = new Audio();
    let done = false;
    let timer = 0;
    const finish = (ok) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      probe.onloadedmetadata = null;
      probe.onerror = null;
      try {
        probe.pause();
        probe.removeAttribute('src');
        probe.load();
      } catch (e) {}
      URL.revokeObjectURL(url);
      resolve(ok);
    };
    timer = setTimeout(() => finish(false), 5000);
    probe.preload = 'metadata';
    probe.onloadedmetadata = () => finish(true);
    probe.onerror = () => finish(false);
    probe.src = url;
    probe.load();
  });
}

export async function download(id, repo) {
  for (const mirror of [false, true]) {
    try {
      const res = await fetch(audioUrl(id, repo, mirror), { mode: 'cors' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.blob();
    } catch (e) {}
  }
  return null;
}

export async function grabCover(id, blob) {
  if (hasCover(id)) return;
  try {
    const head = await blob.slice(0, 262144).arrayBuffer();
    const pic = extractCover(new Uint8Array(head));
    // Кэшируем только ту картинку, которую WebKit смог декодировать.
    if (pic && (await rememberCover(id, pic, true))) cacheApi.putCover(id, pic);
  } catch (e) {}
}

// Скачать трек в оффлайн-кэш: сначала смотрим, нет ли целого файла на диске.
// Возвращает true, если файл теперь лежит в кэше.
export async function cacheTrack(id, repo) {
  let blob = await cacheApi.get(id);
  if (blob && !(await playable(blob))) blob = null;
  if (!blob) blob = await download(id, repo);
  if (!blob || !(await playable(blob))) return false;
  await cacheApi.put(id, blob);
  grabCover(id, blob);
  return true;
}
