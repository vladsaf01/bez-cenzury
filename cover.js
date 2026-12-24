import {jsx as _jsx} from "react/jsx-runtime";import { useEffect, useRef, useState } from 'react';
import { cacheApi } from './store.js';
import { isLocal } from './format.js';
import { findExternalCover, forgetExternalCover, readExternalCover } from './externalCovers.js';

// Обложки: сначала встроенная в MP3 картинка, иначе — внешняя (iTunes)
// или плитка с нотами.
const urls = new Map(); // id -> URL уже проверенной картинки (blob или внешний)
const sources = new Map(); // id -> откуда картинка: embedded / external
const broken = new Set(); // картинки, которые WebKit не смог декодировать
const checking = new Map(); // id -> Promise, чтобы не проверять одну картинку дважды
const badUrls = new Set(); // внешние URL, которые не загрузились

// Проверяем внешний URL на отдельном <img>: ошибка такой картинки не попадает
// в приложение, а битый URL не будет вставлен в видимый DOM.
const probeUrl = (url) => {
  if (!url || badUrls.has(url)) return Promise.resolve(false);
  return new Promise((resolve) => {
    let done = false;
    const img = new Image();
    const timer = setTimeout(() => finish(false), 8000);
    const finish = (ok) => {
      if (done) return;
      done = true;
      clearTimeout(timer);
      img.onload = null;
      img.onerror = null;
      if (ok && img.naturalWidth > 0) {
        resolve(true);
      } else {
        badUrls.add(url);
        resolve(false);
      }
    };
    img.onload = () => finish(true);
    img.onerror = () => finish(false);
    try {
      img.referrerPolicy = 'no-referrer';
    } catch (e) {}
    img.src = url;
  });
};

export const hasCover = (id) => urls.has(id);
export const coverSource = (id) => sources.get(id) || null;
// Готовый URL обложки, если она уже загружена и проверена.
export const coverUrl = (id) => urls.get(id) || null;

// Внешняя обложка не перекрывает встроенную/локальную.
export function rememberExternalCover(id, url) {
  try {
    if (!id || !url) return;
    const cur = urls.get(id);
    const src = sources.get(id);
    if (cur && src && src !== 'external') return;
    if (cur === url) return;
    urls.set(id, url);
    sources.set(id, 'external');
    window.dispatchEvent(new CustomEvent('cover', { detail: id }));
  } catch (e) {}
}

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

// Возвращает готовый blob-URL или null, если картинка битая (тогда — плитка с нотами).
export async function rememberCover(id, blob, force, source = 'embedded') {
  const known = urls.get(id);
  // Встроенную обложку никогда не подменяем внешней; внешнюю — заменяем встроенной.
  const replaceExternal = sources.get(id) === 'external' && source !== 'external';
  if (known && !replaceExternal) return known;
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
    if (again && !(source !== 'external' && sources.get(id) === 'external')) return again;
    broken.delete(id);
    let url = null;
    try {
      url = URL.createObjectURL(blob);
    } catch (e) {
      return null;
    }
    urls.set(id, url);
    sources.set(id, source);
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

// Единая заглушка обложки: один премиальный фиолетовый градиент для всех треков без картинки.
export const tileFor = () =>
  'radial-gradient(circle at 30% 22%, rgba(255,255,255,0.24), transparent 46%), linear-gradient(145deg, #3b1d77 0%, #6d28d9 52%, #9d3bc7 100%)';

const NOTE =
  'M9 18.5a2.5 2.5 0 1 1-1.6-2.34V6.2l9.6-2.2v9.66a2.5 2.5 0 1 1-1.6-2.34V7.05l-6.4 1.47z';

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
      // Сначала встроенная/локальная картинка, и только если её нет — внешняя.
      const verifyExternal = async (externalUrl) => {
        const ok = await probeUrl(externalUrl);
        if (!ok) {
          forgetExternalCover(id, externalUrl);
          return null;
        }
        return externalUrl;
      };
      const load = async () => {
        try {
          const cached = await cacheApi.getCover(id);
          if (cached) return { blob: cached };
          if (isLocal(track)) {
            try {
              const res = await fetch(`./media/${id}.jpg`);
              if (res.ok) return { blob: await res.blob() };
            } catch (e) {}
          }
          const known = readExternalCover(id);
          if (known) {
            if (known.status === 'found' && known.url) {
              const verified = await verifyExternal(known.url);
              if (verified && alive) {
                rememberExternalCover(id, verified);
                return { url: urls.get(id) || verified };
              }
              if (!verified && alive) {
                // Битый внешний URL забыт — пробуем найти обложку заново.
              }
            } else {
              return {};
            }
          }
          if (!alive) return {};
          const found = await findExternalCover(track);
          if (found && found.status === 'found' && found.url) {
            const verified = await verifyExternal(found.url);
            if (verified) {
              rememberExternalCover(id, verified);
              return { url: urls.get(id) || verified };
            }
          }
          return {};
        } catch (e) {
          return {};
        }
      };
      load()
        .then(async (res) => {
          if (!alive || !res) return;
          if (res.blob) {
            const good = await rememberCover(id, res.blob);
            if (!alive) return;
            if (good) {
              setUrl(good);
              poke(good);
            } else {
              // Битая картинка в кэше: забываем её, иначе она будет падать каждый раз.
              cacheApi.delCover(id);
            }
          } else if (res.url) {
            const good = urls.get(id) || res.url;
            setUrl(good);
            poke(good);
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

  const style = { width: size, height: size, borderRadius: round ? '50%' : Math.round(size * 0.18) };
  if (url)
    return (
      _jsx('img', {
        className: "cover",
        src: url,
        alt: "",
        style: style,
        onError: () => {
          try {
            if (coverSource(id) === 'external') {
              const failed = urls.get(id) || url;
              if (failed) {
                badUrls.add(failed);
                forgetExternalCover(id, failed);
              }
              urls.delete(id);
              sources.delete(id);
              window.dispatchEvent(new CustomEvent('cover', { detail: id }));
            }
          } catch (e) {}
        },}
      )
    );
  const label = track[1] || track[2];
  const note = Math.max(12, Math.round(size * 0.42));
  return (
    _jsx('div', { className: "cover ph" , style: { ...style, background: tileFor(label) }, children: 
      _jsx('svg', {
        className: "ph-note",
        viewBox: "0 0 24 24"   ,
        width: note,
        height: note,
        fill: "currentColor",
        'aria-hidden': "true",
 children: 
        _jsx('path', { d: NOTE,} )
      })
    })
  );
}
