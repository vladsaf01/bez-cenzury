// Один трек: проверка файла, скачивание с зеркалом и обложка из тегов.
import { cacheApi } from '../store.js';
import { audioUrl, extractCover, loadOverrides, overrideUrl } from '../meta.js';
import { coverSource, hasCover, rememberCover } from '../cover.js';

// Файл проверяем на отдельном плеере, пока он никуда не вставлен: ошибка
// такого элемента не всплывает до window и не считается сбоем приложения.
//
// iOS не играет Blob с типом application/octet-stream (с сервера он приходит
// именно таким, плюс nosniff): WebKit отвечает «источник не поддерживается».
// Поэтому тип определяем по первым байтам и оборачиваем файл в правильный MIME.
export async function typedBlob(blob) {
  if (!blob || !blob.size) return blob;
  if (/^audio\//.test(blob.type || '')) return blob;
  let head = new Uint8Array(0);
  try {
    head = new Uint8Array(await blob.slice(0, 16).arrayBuffer());
  } catch (e) {
    return blob;
  }
  const ascii = (from, to) => {
    let out = '';
    for (let i = from; i < to && i < head.length; i++) out += String.fromCharCode(head[i]);
    return out;
  };
  let type = '';
  if (ascii(4, 8) === 'ftyp') type = 'audio/mp4';
  else if (head[0] === 0x49 && head[1] === 0x44 && head[2] === 0x33) type = 'audio/mpeg'; // ID3
  else if (head[0] === 0xff && (head[1] & 0xe0) === 0xe0) type = 'audio/mpeg'; // кадр MP3
  else if (ascii(0, 4) === 'OggS') type = 'audio/ogg';
  else if (ascii(0, 4) === 'fLaC') type = 'audio/flac';
  if (!type) return blob;
  try {
    return new Blob([blob], { type });
  } catch (e) {
    return blob;
  }
}

export function playable(blob) {
  return new Promise(async (resolve) => {
    if (!blob || !blob.size) {
      resolve(false);
      return;
    }
    let url = '';
    try {
      url = URL.createObjectURL(await typedBlob(blob));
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
  // Внешняя обложка не должна мешать достать встроенную из файла.
  if (hasCover(id) && coverSource(id) !== 'external') return;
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
  await loadOverrides();
  const ov = overrideUrl(id);
  const fresh = !ov || cacheApi.version(id) === ov;
  let blob = fresh ? await cacheApi.get(id) : null;
  if (!fresh) await cacheApi.del(id);
  if (blob && !(await playable(blob))) blob = null;
  if (!blob) blob = await download(id, repo);
  if (!blob || !(await playable(blob))) return false;
  if (ov) cacheApi.setVersion(id, ov);
  await cacheApi.put(id, blob);
  grabCover(id, blob);
  return true;
}
