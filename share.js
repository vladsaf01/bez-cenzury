// Поделиться треком: ссылка на приложение и сам файл через системный шит iOS.
import { download } from './hooks/playerSource.js';
import { isLocal } from './format.js';

const SITE = 'https://vladsaf01.github.io/bez-cenzury/';

// Ссылка открывает приложение сразу на этом треке.
export const trackLink = (id) => `${SITE}#t=${encodeURIComponent(id)}`;

export async function copyText(text) {
  try {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch (e) {}
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch (e) {
    return false;
  }
}

export async function shareLink(track) {
  const url = trackLink(track[0]);
  const text = `${track[1]} — ${track[2]}`;
  try {
    if (navigator.share) {
      await navigator.share({ title: text, text, url });
      return 'share';
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return 'cancel';
  }
  return (await copyText(url)) ? 'copy' : 'fail';
}

async function trackBlob(track) {
  if (isLocal(track)) {
    try {
      const res = await fetch(`./media/${track[5]}`);
      if (res.ok) return await res.blob();
    } catch (e) {}
    return null;
  }
  return download(track[0], track[4]);
}

export async function shareFile(track) {
  const blob = await trackBlob(track);
  if (!blob || !blob.size) return 'fail';
  const name = String(track[5] || '');
  let type = blob.type && /^audio\//.test(blob.type) ? blob.type : '';
  if (!type) {
    type = /\.mp3$/i.test(name) ? 'audio/mpeg' : 'audio/mp4';
  }
  const ext = type === 'audio/mpeg' ? 'mp3' : 'm4a';
  let file;
  try {
    file = new File([blob], `${track[0]}.${ext}`, { type });
  } catch (e) {
    return 'fail';
  }
  try {
    if (navigator.share && navigator.canShare && navigator.canShare({ files: [file] })) {
      await navigator.share({ files: [file], title: `${track[1]} — ${track[2]}` });
      return 'share';
    }
  } catch (e) {
    if (e && e.name === 'AbortError') return 'cancel';
  }
  // Иначе — сохраняем в «Файлы», оттуда человек отправит сам.
  try {
    const a = document.createElement('a');
    const u = URL.createObjectURL(blob);
    a.href = u;
    a.download = file.name;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(u), 10000);
    return 'download';
  } catch (e) {
    return 'fail';
  }
}
