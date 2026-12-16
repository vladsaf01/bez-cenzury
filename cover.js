import {jsx as _jsx} from "react/jsx-runtime";import { useEffect, useRef, useState } from 'react';
import { cacheApi } from './store.js';
import { isLocal } from './format.js';

// Обложки: сначала встроенная в MP3 картинка, иначе — плитка с инициалами.
const urls = new Map(); // id -> blob-URL уже проверенной картинки
const broken = new Set(); // картинки, которые WebKit не смог декодировать
const checking = new Map(); // id -> Promise, чтобы не проверять одну картинку дважды

export const hasCover = (id) => urls.has(id);
// Готовый blob-URL обложки, если она уже загружена и проверена.
export const coverUrl = (id) => urls.get(id) || null;

// Картинку проверяем на отдельном <img>, пока она никуда не вставлена: ошибка
// такого элемента не всплывает до window и не считается сбоем приложения.
function decodes(blob) {
  return new Promise((resolve) => {
    if (!blob || !blob.size || !/^image\//i.test(blob.type || '')) {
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
    const img = new Image();
    let done = false;
    const finish = (ok) => {
      if (done) return;
      done = true;
      img.onload = null;
      img.onerror = null;
      URL.revokeObjectURL(url);
      resolve(ok);
    };
    img.onload = () => finish(true);
    img.onerror = () => finish(false);
    img.src = url;
    if (img.decode) img.decode().then(() => finish(true), () => finish(false));
  });
}

// Возвращает готовый blob-URL или null, если картинка битая (тогда — плитка с инициалами).
export async function rememberCover(id, blob, force) {
  const known = urls.get(id);
  if (known) return known;
  if (!force && broken.has(id)) return null;
  const running = checking.get(id);
  if (running) return running;

  const job = (async () => {
    let ok = false;
    try {
      ok = await decodes(blob);
    } catch (e) {
      ok = false;
    }
    if (!ok) {
      broken.add(id);
      return null;
    }
    const again = urls.get(id);
    if (again) return again;
    broken.delete(id);
    let url = null;
    try {
      url = URL.createObjectURL(blob);
    } catch (e) {
      return null;
    }
    urls.set(id, url);
    try {
      window.dispatchEvent(new CustomEvent('cover', { detail: id }));
    } catch (e) {}
    return url;
  })();

  checking.set(id, job);
  const url = await job;
  checking.delete(id);
  return url;
}

const hash = (s) => {
  let h = 0;
  for (let i = 0; i < (s || '').length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
  return Math.abs(h);
};

export const tileFor = (s) => {
  const h = hash(s || '?') % 360;
  return `linear-gradient(135deg, hsl(${h} 62% 46%), hsl(${(h + 38) % 360} 68% 28%))`;
};

const initials = (s) => {
  const p = (s || '?').trim().split(/\s+/).filter(Boolean);
  if (p.length > 1) return (((p[0] || '?')[0] || '?') + (p[1][0] || '')).toUpperCase();
  return (p[0] || '?').slice(0, 2).toUpperCase();
};

export default function Cover({ track, size = 44, round = false, onReady }) {
  const id = track[0];
  const [url, setUrl] = useState(() => urls.get(id) || null);
  const ready = useRef(onReady);
  ready.current = onReady;

  useEffect(() => {
    let alive = true;
    const poke = (u) => {
      if (alive && u && ready.current) ready.current(u);
    };
    if (urls.has(id)) {
      const known = urls.get(id);
      setUrl(known);
      poke(known);
    } else {
      setUrl(null);
      // У треков из сети обложка лежит рядом с файлом: media/<id>.jpg.
      const load = async () => {
        const cached = await cacheApi.getCover(id);
        if (cached || !isLocal(track)) return cached;
        try {
          const res = await fetch(`./media/${id}.jpg`);
          return res.ok ? await res.blob() : null;
        } catch (e) {
          return null;
        }
      };
      load()
        .then(async (blob) => {
          if (!alive || !blob) return;
          const good = await rememberCover(id, blob);
          if (!alive) return;
          if (good) {
            setUrl(good);
            poke(good);
          } else {
            // Битая картинка в кэше: забываем её, иначе она будет падать каждый раз.
            cacheApi.delCover(id);
          }
        })
        .catch(() => {});
    }
    const onCover = (e) => {
      if (e.detail === id) {
        const fresh = urls.get(id) || null;
        setUrl(fresh);
        poke(fresh);
      }
    };
    window.addEventListener('cover', onCover);
    return () => {
      alive = false;
      window.removeEventListener('cover', onCover);
    };
  }, [id]);

  const style = { width: size, height: size, borderRadius: round ? '50%' : Math.round(size * 0.16) };
  if (url) return _jsx('img', { className: "cover", src: url, alt: "", style: style,} );
  const label = track[1] || track[2];
  return (
    _jsx('div', {
      className: "cover ph" ,
      style: {
        ...style,
        background: tileFor(label),
        fontSize: Math.max(12, Math.round(size * 0.3)),
      },
 children: 
      initials(label)
    })
  );
}
