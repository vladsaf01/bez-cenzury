 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }// Плеер и оффлайн-кэш: звук, очередь, скачивание. Живёт отдельно от экранов.
import { useEffect, useRef, useState } from 'react';
import { KEEP } from '../constants.js';
import { isLocal, plural } from '../format.js';
import { cacheApi } from '../store.js';
import { cacheTrack, download, grabCover, playable, typedBlob } from './playerSource.js';

// visibleRef — список, из которого листается «следующий», на момент клика.
export function usePlayer({ tracks, byId, visibleRef, onNotice }) {
  const [now, setNow] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [pos, setPos] = useState(0);
  const [dur, setDur] = useState(0);
  const [error, setError] = useState('');
  const [cached, setCached] = useState(new Set());
  const [busyCache, setBusyCache] = useState(new Set());
  const [idbOk, setIdbOk] = useState(true);
  const [fromCache, setFromCache] = useState(false);
  const [queue, setQueue] = useState([]);
  const [cacheBytes, setCacheBytes] = useState(0);

  const audio = useRef(null);
  const urls = useRef(new Map());
  const playSeq = useRef(0);
  const onEnded = useRef(null);

  // Плеер живёт вне документа: ошибка загрузки файла тогда не всплывает до window,
  // и приложение не падает целиком, а просто показывает сообщение.
  useEffect(() => {
    const a = new Audio();
    a.preload = 'none';
    const onPlay = () => {
      setPlaying(true);
      // Файл пошёл — прошлая ошибка больше не актуальна.
      setError('');
    };
    const onPause = () => setPlaying(false);
    const onTime = () => setPos(a.currentTime || 0);
    const onMeta = () => {
      if (isFinite(a.duration) && a.duration > 0) setDur(a.duration);
    };
    const onErr = () => {
      setLoading(false);
      setPlaying(false);
    };
    const ended = () => {
      const fn = onEnded.current;
      if (fn) fn();
    };
    a.addEventListener('play', onPlay);
    a.addEventListener('pause', onPause);
    a.addEventListener('timeupdate', onTime);
    a.addEventListener('loadedmetadata', onMeta);
    a.addEventListener('error', onErr);
    a.addEventListener('ended', ended);
    audio.current = a;
    return () => {
      a.removeEventListener('play', onPlay);
      a.removeEventListener('pause', onPause);
      a.removeEventListener('timeupdate', onTime);
      a.removeEventListener('loadedmetadata', onMeta);
      a.removeEventListener('error', onErr);
      a.removeEventListener('ended', ended);
      try {
        a.pause();
        a.removeAttribute('src');
        a.load();
      } catch (e) {}
      audio.current = null;
    };
  }, []);

  useEffect(() => {
    let alive = true;
    (async () => {
      const ok = await cacheApi.available();
      if (!alive) return;
      setIdbOk(ok);
      if (!ok) return;
      cacheApi.persist();
      const list = await cacheApi.list();
      if (alive) setCached(list);
    })();
    return () => {
      alive = false;
    };
  }, []);

  // Откуда взять звук: из кэша на телефоне или из сети. Ссылки на файлы держим
  // в небольшом запасе, чтобы переключение между треками было мгновенным.
  const sourceFor = async (t) => {
    const hit = urls.current.get(t[0]);
    if (hit) return { url: hit.url, disk: hit.disk };

    let blob = null;
    let disk = false;
    if (isLocal(t)) {
      // Скачанное из сети уже лежит файлом в папке приложения.
      const res = await fetch(`./media/${t[5]}`);
      if (!res.ok) throw new Error('нет файла');
      blob = await res.blob();
      disk = true;
    } else if (idbOk) {
      const stored = await cacheApi.get(t[0]);
      if (stored) {
        if (await playable(stored)) {
          blob = stored;
          disk = true;
        } else {
          // Файл в кэше побился (iOS вычищает такие хранилища) — забываем и качаем заново.
          cacheApi.del(t[0]);
          setCached((prev) => {
            const n = new Set(prev);
            n.delete(t[0]);
            return n;
          });
        }
      }
    }
    if (!blob) {
      blob = await download(t[0], t[4]);
      if (!blob || !(await playable(blob))) throw new Error('нет файла');
    }
    grabCover(t[0], blob);

    const url = URL.createObjectURL(await typedBlob(blob));
    urls.current.set(t[0], { url, disk });
    const keys = [...urls.current.keys()];
    while (keys.length > KEEP) {
      const old = keys.shift();
      const rec = urls.current.get(old);
      if (rec && rec.url !== _optionalChain([audio, 'access', _ => _.current, 'optionalAccess', _2 => _2.src])) URL.revokeObjectURL(rec.url);
      urls.current.delete(old);
    }
    if (!disk && idbOk) {
      cacheApi
        .put(t[0], blob)
        .then(() => setCached((prev) => new Set(prev).add(t[0])))
        .catch(() => {});
    }
    return { url, disk };
  };

  const play = async (t) => {
    const a = audio.current;
    if (!a) return;
    const seq = playSeq.current + 1;
    playSeq.current = seq;
    setError('');
    setNow(t);
    setPos(0);
    setDur(t[3] || 0);
    setPlaying(false);
    setLoading(true);
    try {
      const { url, disk } = await sourceFor(t);
      if (seq !== playSeq.current) return;
      setFromCache(disk);
      a.src = url;
      await a.play();
    } catch (e) {
      if (seq !== playSeq.current) return;
      const blocked = e && e.name === 'NotAllowedError';
      setError(
        blocked
          ? 'Браузер не дал включить звук сам — нажми play ещё раз.'
          : 'Не удалось загрузить файл. Включи VPN и попробуй снова. Если не помогло — попроси Владислава обновить репозиторий.',
      );
    }
    if (seq === playSeq.current) setLoading(false);
  };

  const toggle = () => {
    const a = audio.current;
    if (!a || !now || loading) return;
    if (a.paused) a.play().catch(() => {});
    else a.pause();
  };

  const step = (dir) => {
    if (!now) return;
    if (dir === 1 && queue.length) {
      const nextUp = byId.get(queue[0]);
      setQueue(queue.slice(1));
      if (nextUp) {
        play(nextUp);
        return;
      }
    }
    const visible = (visibleRef.current || []).filter((t) => t[4] !== -1);
    const list = visible.length ? visible : tracks;
    const i = list.findIndex((t) => t[0] === now[0]);
    const next = list[(i + dir + list.length) % list.length];
    if (next) play(next);
  };

  const seek = (value) => {
    const a = audio.current;
    if (a) a.currentTime = value;
    setPos(value);
  };

  const markUncached = (id) => {
    setCached((prev) => {
      const n = new Set(prev);
      n.delete(id);
      return n;
    });
    setBusyCache((prev) => {
      const n = new Set(prev);
      n.delete(id);
      return n;
    });
  };

  const toggleCache = async (t) => {
    if (isLocal(t)) {
      onNotice('этот трек уже лежит на телефоне');
      return;
    }
    if (!idbOk) return;
    const id = t[0];
    if (cached.has(id)) {
      await cacheApi.del(id);
      markUncached(id);
      const rec = urls.current.get(id);
      if (rec) rec.disk = false;
      if (now && now[0] === id) setFromCache(false);
      return;
    }
    setBusyCache((prev) => new Set(prev).add(id));
    try {
      if (await cacheTrack(id, t[4])) {
        setCached((prev) => new Set(prev).add(id));
      } else {
        onNotice('этот файл не скачался — проверь сеть');
      }
    } catch (e) {
      onNotice('не удалось сохранить трек');
    }
    setBusyCache((prev) => {
      const n = new Set(prev);
      n.delete(id);
      return n;
    });
  };

  const playNext = (t) => {
    setQueue((q) => [t[0], ...q]);
    onNotice(`«${t[2]}» заиграет следующим`);
  };

  const toQueue = (t) => {
    setQueue((q) => [...q, t[0]]);
    onNotice(`«${t[2]}» в очереди: ${queue.length + 1}`);
  };

  // Сколько места занимает скачанное.
  const refreshUsage = async () => {
    try {
      setCacheBytes(await cacheApi.usage());
    } catch (e) {}
  };

  useEffect(() => {
    refreshUsage();
  }, []);

  useEffect(() => {
    refreshUsage();
  }, [cached]);

  const clearCache = async () => {
    await cacheApi.clearAll();
    setCached(new Set());
    setCacheBytes(0);
    if (now) setFromCache(false);
    onNotice('скачанное стёрто');
  };

  // Скачать сразу список (папку, лайки): по одному файлу, без спешки.
  const cacheMany = async (list) => {
    const targets = (list || []).filter((t) => t && t[4] !== -1 && !isLocal(t) && !cached.has(t[0]));
    if (!targets.length) {
      onNotice('всё уже скачано');
      return;
    }
    onNotice(`качаю ${targets.length} ${plural(targets.length, 'трек', 'трека', 'треков')}…`);
    let ok = 0;
    for (const t of targets) {
      setBusyCache((prev) => new Set(prev).add(t[0]));
      try {
        if (await cacheTrack(t[0], t[4])) {
          setCached((prev) => new Set(prev).add(t[0]));
          ok += 1;
        }
      } catch (e) {}
      setBusyCache((prev) => {
        const n = new Set(prev);
        n.delete(t[0]);
        return n;
      });
    }
    refreshUsage();
    onNotice(`скачано ${ok} из ${targets.length}`);
  };

  useEffect(() => {
    onEnded.current = () => step(1);
  });

  return {
    now,
    playing,
    loading,
    pos,
    dur,
    error,
    clearError: () => setError(''),
    cached,
    busyCache,
    idbOk,
    fromCache,
    queue,
    cacheBytes,
    clearCache,
    cacheMany,
    play,
    toggle,
    step,
    seek,
    toggleCache,
    playNext,
    toQueue,
  };
}
