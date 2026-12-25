 function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }// Плеер и оффлайн-кэш: звук, очередь, скачивание. Живёт отдельно от экранов.
import { useEffect, useRef, useState } from 'react';
import { KEEP } from '../constants.js';
import { isLocal, letter, plural } from '../format.js';
import { cacheApi } from '../store.js';
import { loadOverrides, mp4DurationFrom, overrideUrl } from '../meta.js';
import { coverUrl, tileFor } from '../cover.js';
import { cacheTrack, download, grabCover, playable, typedBlob } from './playerSource.js';

const mediaSession = () => {
  try {
    return typeof navigator !== 'undefined' && navigator.mediaSession ? navigator.mediaSession : null;
  } catch (e) {
    return null;
  }
};

// Запасная обложка для шторки, если картинки у трека нет: 512×512 PNG
// в цветах плитки с буквой — как у заглушек в списках.
const fallbackArtwork = (track) => {
  try {
    if (typeof document === 'undefined') return null;
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const ctx = canvas.getContext('2d');
    if (!ctx) return null;
    const label = track[1] || track[2] || '?';
    const gradient = tileFor(label);
    const hsl = [...gradient.matchAll(/hsl\(\s*(\d+)\s+(\d+)%\s+(\d+)%\s*\)/g)].map(
      (m) => `hsl(${m[1]}, ${m[2]}%, ${m[3]}%)`,
    );
    const g = ctx.createLinearGradient(0, 0, 512, 512);
    g.addColorStop(0, hsl[0] || 'hsl(270, 62%, 46%)');
    g.addColorStop(1, hsl[1] || hsl[0] || 'hsl(308, 68%, 28%)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 512, 512);
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = '700 240px -apple-system, system-ui, sans-serif';
    ctx.fillText(letter(label), 256, 272);
    const url = canvas.toDataURL('image/png');
    return /^data:image\/png/.test(url) ? url : null;
  } catch (e) {
    return null;
  }
};

// Виджет блокировки iOS: название, исполнитель и обложка текущего трека.
const setTrackMetadata = (track) => {
  try {
    const ms = mediaSession();
    if (!ms || !track) return;
    const cover = coverUrl(track[0]) || fallbackArtwork(track);
    const data = {
      title: track[2] || '',
      artist: track[1] || '',
      album: 'Без цензуры',
    };
    if (cover) {
      const art = { src: cover, sizes: '512x512' };
      if (/^data:image\/png/.test(cover)) art.type = 'image/png';
      data.artwork = [art];
    }
    ms.metadata = typeof MediaMetadata === 'function' ? new MediaMetadata(data) : data;
  } catch (e) {}
};

const orderKey = (arr) => (arr || []).map((t) => t[0]).join('|');

const shuffleInPlace = (arr) => {
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
};

// Один перемешанный порядок списка. keepFirst ставит текущий трек первым,
// чтобы «Предыдущий» возвращал на уже сыгранный; prev не даёт повторить прежний порядок.
const makeShuffledOrder = (list, { keepFirst, avoidFirst, prev } = {}) => {
  const prevKey = prev ? orderKey(prev) : null;
  const build = () => {
    let out = shuffleInPlace(list.slice());
    if (keepFirst) {
      const cur = out.find((t) => t[0] === keepFirst);
      if (cur) out = [cur, ...shuffleInPlace(out.filter((t) => t[0] !== keepFirst))];
    }
    if (avoidFirst && out.length > 1 && out[0][0] === avoidFirst && out[0][0] !== keepFirst) {
      const j = 1 + Math.floor(Math.random() * (out.length - 1));
      [out[0], out[j]] = [out[j], out[0]];
    }
    return out;
  };
  let out = build();
  for (let n = 0; n < 24 && prevKey && out.length > 1 && orderKey(out) === prevKey; n++) {
    out = build();
  }
  if (prevKey && out.length > 1 && orderKey(out) === prevKey) {
    if (keepFirst && out.length > 2) [out[1], out[2]] = [out[2], out[1]];
    else [out[0], out[1]] = [out[1], out[0]];
  }
  return out;
};

// Размер плейлиста «Моей волны»: 20 случайных треков из пула.
const WAVE_SIZE = 20;
const sampleWave = (list, seedId) => {
  const seed = seedId ? list.find((t) => t[0] === seedId) : null;
  if (list.length <= WAVE_SIZE) {
    return seed ? [seed, ...list.filter((t) => t[0] !== seedId)] : list.slice();
  }
  const picked = new Set(seed ? [seed[0]] : []);
  const rest = list.filter((t) => !seed || t[0] !== seedId).slice();
  while (picked.size < WAVE_SIZE && rest.length) {
    const k = Math.floor(Math.random() * rest.length);
    picked.add(rest[k][0]);
    rest.splice(k, 1);
  }
  const ordered = list.filter((t) => picked.has(t[0]));
  return seed ? [seed, ...ordered.filter((t) => t[0] !== seedId)] : ordered;
};

// visibleRef — список, из которого листается «следующий», на момент клика.
export function usePlayer({ tracks, byId, visibleRef, onNotice, disliked, onPlayStart }) {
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
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState('off');

  const audio = useRef(null);
  const activeSrcRef = useRef(null);
  const urls = useRef(new Map());
  const playSeq = useRef(0);
  const onEnded = useRef(null);
  // Снимок «Мне нравится» на момент запуска «Моей волны»: смена экранов его не меняет.
  const wavePool = useRef(null);
  // Плейлист активной «Моей волны»: исходный порядок и добавленные вручную треки.
  const waveActiveRef = useRef(false);
  const waveBaseRef = useRef([]);
  const manualIdsRef = useRef([]);
  // Текущий перемешанный порядок и позиция в нём.
  const orderRef = useRef([]);
  const orderSourceRef = useRef('');
  const orderPosRef = useRef(-1);
  // Прежний порядок: при новом включении «Перемешать» он не должен повториться.
  const lastShuffleRef = useRef(null);
  // Актуальные действия для Media Session.
  const actionsRef = useRef({});
  // Трек, который сейчас реально стартовал: пишем в историю один раз на запуск.
  const pendingPlayRef = useRef(null);
  // Длительность из метаданных трека: страховка от двойного a.duration у fragmented M4A.
  const durMetaRef = useRef(0);
  // Один переход на next на трек, в том числе когда WebKit не шлёт ended у fragmented M4A.
  const endedOnceRef = useRef(false);
  const onPlayStartRef = useRef(null);
  onPlayStartRef.current = onPlayStart;

  // Кнопки системного виджета: play/pause, prev/next и перемотка в шторке.
  // На iOS обработчики нужно ставить заново в момент реального старта звука,
  // а дефолтные ±10 сек (seekbackward/seekforward) явно сбрасывать — иначе они
  // перекрывают previoustrack/nexttrack.
  const registerMediaActions = () => {
    try {
      const ms = mediaSession();
      if (!ms || typeof ms.setActionHandler !== 'function') return;
      const bind = (action, fn) => {
        try {
          ms.setActionHandler(action, fn);
        } catch (e) {}
      };
      bind('seekbackward', null);
      bind('seekforward', null);
      bind('play', () => {
        const run = actionsRef.current.play;
        if (run) run();
      });
      bind('pause', () => {
        const run = actionsRef.current.pause;
        if (run) run();
      });
      bind('previoustrack', () => {
        const run = actionsRef.current.step;
        if (run) run(-1);
      });
      bind('nexttrack', () => {
        const run = actionsRef.current.step;
        if (run) run(1);
      });
    } catch (e) {}
  };

  // Плеер живёт вне документа: ошибка загрузки файла тогда не всплывает до window,
  // и приложение не падает целиком, а просто показывает сообщение.
  useEffect(() => {
    const a = new Audio();
    a.preload = 'none';
    // События старого src (timeupdate/play/pause/error) не должны менять состояние
    // нового трека, пока идёт загрузка его источника (activeSrcRef очищается в startTrack).
    const isCurrent = () => !!activeSrcRef.current && a.src === activeSrcRef.current;
    const onPlay = () => {
      if (!isCurrent()) return;
      setPlaying(true);
      // Файл пошёл — прошлая ошибка больше не актуальна.
      setError('');
      const id = pendingPlayRef.current;
      if (id) {
        pendingPlayRef.current = null;
        const record = onPlayStartRef.current;
        if (record) record(id);
      }
    };
    const onPlaying = () => {
      if (!isCurrent()) return;
      // Синхронно в событии playing: только так iOS принимает prev/next вместо ±10 сек.
      registerMediaActions();
    };
    const onPause = () => {
      if (!isCurrent()) return;
      setPlaying(false);
    };
    const syncDur = () => {
      if (!isCurrent()) return;
      const d = a.duration;
      if (!isFinite(d) || d <= 0) return;
      const meta = durMetaRef.current;
      // WebKit для fragmented M4A складывает mvhd и длительность фрагментов (≈2×):
      // держим реальную длительность из метаданных, иначе плеер покажет 6:01 вместо 3:00.
      if (meta > 0 && d > meta * 1.5) {
        setDur((prev) => (prev === meta ? prev : meta));
        return;
      }
      setDur(d);
    };
    const fireEnded = () => {
      if (endedOnceRef.current) return;
      endedOnceRef.current = true;
      const fn = onEnded.current;
      if (fn) fn();
    };
    const onTime = () => {
      if (!isCurrent()) return;
      const t = a.currentTime || 0;
      setPos(t);
      syncDur();
      const meta = durMetaRef.current;
      // Fragmented M4A: WebKit показывает duration ≈ 2× и не присылает ended,
      // когда реальные сэмплы кончились. Завершаем трек у реального конца.
      if (meta > 0 && a.duration > meta * 1.5 && t >= meta - 0.15) {
        fireEnded();
      }
    };
    const onMeta = () => {
      if (!isCurrent()) return;
      syncDur();
    };
    const onErr = () => {
      if (!isCurrent()) return;
      pendingPlayRef.current = null;
      setLoading(false);
      setPlaying(false);
    };
    const ended = () => {
      if (!isCurrent()) return;
      fireEnded();
    };
    a.addEventListener('play', onPlay);
    a.addEventListener('playing', onPlaying);
    a.addEventListener('pause', onPause);
    a.addEventListener('timeupdate', onTime);
    a.addEventListener('loadedmetadata', onMeta);
    a.addEventListener('durationchange', onMeta);
    a.addEventListener('progress', onMeta);
    a.addEventListener('canplay', onMeta);
    a.addEventListener('playing', onMeta);
    a.addEventListener('error', onErr);
    a.addEventListener('ended', ended);
    audio.current = a;
    return () => {
      a.removeEventListener('play', onPlay);
      a.removeEventListener('playing', onPlaying);
      a.removeEventListener('pause', onPause);
      a.removeEventListener('timeupdate', onTime);
      a.removeEventListener('loadedmetadata', onMeta);
      a.removeEventListener('durationchange', onMeta);
      a.removeEventListener('progress', onMeta);
      a.removeEventListener('canplay', onMeta);
      a.removeEventListener('playing', onMeta);
      a.removeEventListener('error', onErr);
      a.removeEventListener('ended', ended);
      activeSrcRef.current = null;
      try {
        a.pause();
        a.removeAttribute('src');
        a.load();
      } catch (e) {}
      audio.current = null;
    };
  }, []);

  // Обложка приходит асинхронно — обновляем метаданные, когда она появилась.
  useEffect(() => {
    if (!now) return;
    const update = (e) => {
      try {
        if (!e || e.detail === undefined || e.detail === now[0]) setTrackMetadata(now);
      } catch (err) {}
    };
    setTrackMetadata(now);
    try {
      window.addEventListener('cover', update);
      return () => window.removeEventListener('cover', update);
    } catch (e) {}
  }, [now]);

  useEffect(() => {
    try {
      const ms = mediaSession();
      if (!ms) return;
      ms.playbackState = now ? (playing ? 'playing' : 'paused') : 'none';
    } catch (e) {}
  }, [now, playing]);

  useEffect(() => {
    try {
      const ms = mediaSession();
      if (!ms || !now || typeof ms.setPositionState !== 'function') return;
      const duration = dur && isFinite(dur) && dur > 0 ? dur : now[3] || 0;
      if (!duration || !isFinite(duration) || duration <= 0) return;
      const position = Math.max(0, Math.min(duration, pos || 0));
      ms.setPositionState({ duration, position, playbackRate: 1 });
    } catch (e) {}
  }, [now, pos, dur]);

  useEffect(() => {
    let alive = true;
    (async () => {
      const ok = await cacheApi.available();
      if (!alive) return;
      setIdbOk(ok);
      if (!ok) return;
      cacheApi.persist();
      await loadOverrides();
      const list = await cacheApi.list();
      // Если подменённый файл обновился, старый кэш для него больше не подходит.
      for (const id of [...list]) {
        const ov = overrideUrl(id);
        if (ov && cacheApi.version(id) !== ov) {
          await cacheApi.del(id);
          list.delete(id);
        }
      }
      if (alive) setCached(list);
    })();
    return () => {
      alive = false;
    };
  }, []);

  // Откуда взять звук: из кэша на телефоне или из сети. Ссылки на файлы держим
  // в небольшом запасе, чтобы переключение между треками было мгновенным.
  const sourceFor = async (t) => {
    await loadOverrides();
    let outDur = t[3] || 0;
    const hit = urls.current.get(t[0]);
    if (hit) return { url: hit.url, disk: hit.disk, dur: hit.dur || outDur };

    let blob = null;
    let disk = false;
    if (isLocal(t)) {
      // Скачанное из сети уже лежит файлом в папке приложения.
      const res = await fetch(`./media/${t[5]}`);
      if (!res.ok) throw new Error('нет файла');
      blob = await res.blob();
      disk = true;
    } else if (idbOk) {
      const ov = overrideUrl(t[0]);
      const fresh = !ov || cacheApi.version(t[0]) === ov;
      const stored = fresh ? await cacheApi.get(t[0]) : null;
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
      } else if (!fresh) {
        // Старая версия подменённого трека: убираем её и берём актуальный файл.
        await cacheApi.del(t[0]);
        setCached((prev) => {
          const n = new Set(prev);
          n.delete(t[0]);
          return n;
        });
      }
    }
    if (!blob) {
      blob = await download(t[0], t[4]);
      if (!blob || !(await playable(blob))) throw new Error('нет файла');
    }
    grabCover(t[0], blob);
    if (blob) {
      try {
        // Точная длительность из mvhd: у fragmented M4A WebKit складывает
        // mvhd и длительность фрагментов и показывает почти вдвое больше.
        let parsed = mp4DurationFrom(new Uint8Array(await blob.slice(0, 262144).arrayBuffer()), true);
        if (!parsed && blob.size > 262144) {
          const tail = await blob.slice(Math.max(0, blob.size - 262144)).arrayBuffer();
          parsed = mp4DurationFrom(new Uint8Array(tail), true);
        }
        if (parsed > 0) outDur = parsed;
      } catch (e) {}
    }

    const url = URL.createObjectURL(await typedBlob(blob));
    urls.current.set(t[0], { url, disk, dur: outDur });
    const keys = [...urls.current.keys()];
    while (keys.length > KEEP) {
      const old = keys.shift();
      const rec = urls.current.get(old);
      if (rec && rec.url !== _optionalChain([audio, 'access', _2 => _2.current, 'optionalAccess', _3 => _3.src])) URL.revokeObjectURL(rec.url);
      urls.current.delete(old);
    }
    if (!disk && idbOk) {
      const ov = overrideUrl(t[0]);
      if (ov) cacheApi.setVersion(t[0], ov);
      cacheApi
        .put(t[0], blob)
        .then(() => setCached((prev) => new Set(prev).add(t[0])))
        .catch(() => {});
    }
    return { url, disk, dur: outDur };
  };

  const startTrack = async (t) => {
    const a = audio.current;
    if (!a) return;
    const seq = playSeq.current + 1;
    playSeq.current = seq;
    setError('');
    setNow(t);
    setPos(0);
    activeSrcRef.current = null;
    try {
      a.pause();
    } catch (e) {}
    durMetaRef.current = t[3] || 0;
    endedOnceRef.current = false;
    setDur(t[3] || 0);
    setPlaying(false);
    setLoading(true);
    try {
      const { url, disk, dur } = await sourceFor(t);
      if (seq !== playSeq.current) return;
      const realDur = dur || t[3] || 0;
      durMetaRef.current = realDur;
      if (realDur > 0) setDur(realDur);
      setFromCache(disk);
      pendingPlayRef.current = t[0];
      a.src = url;
      activeSrcRef.current = a.src;
      await a.play();
    } catch (e) {
      if (seq !== playSeq.current) return;
      if (!e || e.name !== 'NotAllowedError') pendingPlayRef.current = null;
      const blocked = e && e.name === 'NotAllowedError';
      setError(
        blocked
          ? 'Браузер не дал включить звук сам — нажми play ещё раз.'
          : 'Не удалось загрузить файл. Включи VPN и попробуй снова. Если не помогло — попроси Владислава обновить репозиторий.',
      );
    }
    if (seq === playSeq.current) setLoading(false);
  };

  const sourceList = (shuffling = shuffle) => {
    const playable = (arr) => (arr || []).filter((t) => t && t[4] !== -1);
    const skipDisliked = (list) => (disliked ? list.filter((t) => !disliked.has(t[0])) : list);
    const wave = wavePool.current;
    if (wave) {
      // Снимок «Моей волны» на момент запуска: за его пределы не выходим.
      return skipDisliked(playable(wave));
    }
    let list = playable(visibleRef.current || []);
    if (shuffling) list = skipDisliked(list);
    if (!list.length) {
      list = playable(tracks || []);
      if (shuffling) list = skipDisliked(list);
    }
    return list;
  };

  const buildShuffleOrder = (list, firstId, avoidFirstId) => {
    const order = makeShuffledOrder(list, {
      keepFirst: firstId,
      avoidFirst: avoidFirstId,
      prev: lastShuffleRef.current,
    });
    orderRef.current = order;
    orderSourceRef.current = orderKey(list);
    const at = firstId ? order.findIndex((t) => t[0] === firstId) : -1;
    orderPosRef.current = at;
    lastShuffleRef.current = order;
    return order;
  };

  // Обычный выбор трека пользователем выводит из «Моей волны».
  const play = (t) => {
    wavePool.current = null;
    if (waveActiveRef.current) {
      waveActiveRef.current = false;
      waveBaseRef.current = [];
      setQueue(manualIdsRef.current.slice());
    }
    if (shuffle) {
      orderRef.current = [];
      orderSourceRef.current = '';
      orderPosRef.current = -1;
    }
    return startTrack(t);
  };

  // «Моя волна»: плейлист из 20 случайных треков пула; он же показывается в очереди.
  // seedId — трек, с которого начинается «Моя волна по треку».
  const playWave = (pool, seedId) => {
    const list = (pool || []).filter((t) => t && t[4] !== -1);
    if (!list.length) return false;
    const base = sampleWave(list, seedId);
    waveActiveRef.current = true;
    waveBaseRef.current = base;
    wavePool.current = list;
    const hasSeed = !!(seedId && base.some((t) => t[0] === seedId));
    const order = makeShuffledOrder(base, {
      keepFirst: hasSeed ? seedId : null,
      avoidFirst: !hasSeed && now ? now[0] : null,
      prev: lastShuffleRef.current,
    });
    lastShuffleRef.current = order;
    setShuffle(true);
    setQueue([...order.map((t) => t[0]), ...manualIdsRef.current]);
    if (order[0]) startTrack(order[0]);
    return true;
  };

  const toggle = () => {
    const a = audio.current;
    if (!a || !now || loading) return;
    if (a.paused) a.play().catch(() => {});
    else a.pause();
  };

  const resume = () => {
    try {
      const a = audio.current;
      if (!a || !now) return;
      if (a.paused) {
        const p = a.play();
        if (p && p.catch) p.catch(() => {});
      }
    } catch (e) {}
  };

  const pause = () => {
    try {
      if (audio.current) audio.current.pause();
    } catch (e) {}
  };

  const step = (dir) => {
    if (!now) return false;
    if (!waveActiveRef.current && dir === 1 && queue.length) {
      const nextUp = byId.get(queue[0]);
      setQueue(queue.slice(1));
      manualIdsRef.current = manualIdsRef.current.slice(1);
      if (nextUp && nextUp[4] !== -1) {
        startTrack(nextUp);
        return true;
      }
    }
    if (waveActiveRef.current) {
      const playlist = queue;
      if (!playlist.length) return false;
      const i = playlist.indexOf(now[0]);
      let j;
      if (i < 0) {
        j = dir === 1 ? 0 : playlist.length - 1;
      } else {
        j = i + dir;
        if (j >= playlist.length) {
          if (repeat === 'all') j = 0;
          else if (dir === 1) return false;
          else j = playlist.length - 1;
        }
        if (j < 0) {
          if (repeat === 'all') j = playlist.length - 1;
          else j = 0;
        }
      }
      const next = byId.get(playlist[j]);
      if (!next || next[4] === -1) return false;
      startTrack(next);
      return true;
    }
    const list = sourceList(shuffle);
    if (!list.length) return false;

    if (shuffle) {
      const key = orderKey(list);
      if (!orderRef.current.length || orderSourceRef.current !== key) {
        const firstId = list.some((t) => t[0] === now[0]) ? now[0] : null;
        buildShuffleOrder(list, firstId);
      }
      const order = orderRef.current;
      let pos = order.findIndex((t) => t[0] === now[0]);
      if (pos >= 0) orderPosRef.current = pos;
      else pos = orderPosRef.current;
      let j;
      if (pos < 0) {
        j = dir === 1 ? 0 : order.length - 1;
      } else {
        j = pos + dir;
        if (j >= order.length) {
          if (repeat === 'all') j = 0;
          else if (dir === 1) return false;
          else j = order.length - 1;
        }
        if (j < 0) {
          if (repeat === 'all') j = order.length - 1;
          else j = 0;
        }
      }
      const next = order[j];
      if (!next) return false;
      orderPosRef.current = j;
      startTrack(next);
      return true;
    }

    const i = list.findIndex((t) => t[0] === now[0]);
    let j;
    if (i < 0) {
      j = dir === 1 ? 0 : list.length - 1;
    } else {
      j = i + dir;
      if (j >= list.length) {
        if (repeat === 'all') j = 0;
        else if (dir === 1) return false;
        else j = list.length - 1;
      }
      if (j < 0) {
        if (repeat === 'all') j = list.length - 1;
        else j = 0;
      }
    }
    const next = list[j];
    if (!next) return false;
    startTrack(next);
    return true;
  };

  const toggleShuffle = () => {
    if (waveActiveRef.current) {
      if (shuffle) {
        setShuffle(false);
        setQueue([...waveBaseRef.current.map((t) => t[0]), ...manualIdsRef.current]);
        return;
      }
      setShuffle(true);
      const base = waveBaseRef.current;
      if (!base.length) return;
      const firstId = now && base.some((t) => t[0] === now[0]) ? now[0] : null;
      const order = makeShuffledOrder(base, { keepFirst: firstId, prev: lastShuffleRef.current });
      lastShuffleRef.current = order;
      setQueue([...order.map((t) => t[0]), ...manualIdsRef.current]);
      return;
    }
    if (shuffle) {
      setShuffle(false);
      return;
    }
    setShuffle(true);
    const list = sourceList(true);
    if (list.length) {
      const firstId = now && list.some((t) => t[0] === now[0]) ? now[0] : null;
      buildShuffleOrder(list, firstId);
    }
  };
  const cycleRepeat = () =>
    setRepeat((v) => (v === 'off' ? 'all' : v === 'all' ? 'one' : 'off'));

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
    const id = t[0];
    manualIdsRef.current = [id, ...manualIdsRef.current];
    if (waveActiveRef.current) {
      setQueue((q) => {
        const next = q.slice();
        const at = now ? next.indexOf(now[0]) : -1;
        next.splice(at >= 0 ? at + 1 : 0, 0, id);
        return next;
      });
    } else {
      setQueue((q) => [id, ...q]);
    }
    onNotice(`«${t[2]}» заиграет следующим`);
  };

  const toQueue = (t) => {
    const id = t[0];
    manualIdsRef.current = [...manualIdsRef.current, id];
    setQueue((q) => [...q, id]);
    onNotice(`«${t[2]}» в очереди: ${queue.length + 1}`);
  };

  const removeFromQueue = (index) => {
    const id = queue[index];
    if (id === undefined) return;
    if (waveActiveRef.current) {
      const wb = waveBaseRef.current;
      const bi = wb.findIndex((t) => t[0] === id);
      if (bi >= 0) wb.splice(bi, 1);
      else {
        const mi = manualIdsRef.current.indexOf(id);
        if (mi >= 0) manualIdsRef.current.splice(mi, 1);
      }
    } else {
      manualIdsRef.current = manualIdsRef.current.filter((_, i) => i !== index);
    }
    setQueue((q) => q.filter((_, i) => i !== index));
  };

  const moveQueueTo = (from, to) => {
    if (from < 0 || from >= queue.length) return;
    const dest = Math.max(0, Math.min(queue.length - 1, to));
    if (dest === from) return;
    const id = queue[from];
    const next = queue.slice();
    next.splice(from, 1);
    next.splice(dest, 0, id);
    if (waveActiveRef.current) {
      const wb = waveBaseRef.current;
      const bi = wb.findIndex((t) => t[0] === id);
      if (bi >= 0) {
        const [item] = wb.splice(bi, 1);
        const waveIds = new Set(wb.map((t) => t[0]));
        let at = 0;
        for (let k = 0; k < dest; k++) if (waveIds.has(next[k])) at++;
        wb.splice(at, 0, item);
      } else {
        const m = manualIdsRef.current;
        const mi = m.indexOf(id);
        if (mi >= 0) {
          const [item] = m.splice(mi, 1);
          const manIds = new Set(m);
          let at = 0;
          for (let k = 0; k < dest; k++) if (manIds.has(next[k])) at++;
          m.splice(at, 0, item);
        }
      }
    } else {
      manualIdsRef.current = next.slice();
    }
    setQueue(next);
  };

  const moveQueue = (index, dir) => moveQueueTo(index, index + dir);

  // Тап по треку в очереди: сразу переключаем на него.
  const playFromQueue = (index) => {
    const id = queue[index];
    if (id === undefined) return false;
    const t = byId.get(id);
    if (!t || t[4] === -1) return false;
    if (!waveActiveRef.current) {
      const next = queue.filter((_, i) => i !== index);
      manualIdsRef.current = next.slice();
      setQueue(next);
    }
    startTrack(t);
    return true;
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

  actionsRef.current = { play: resume, pause, step, seek };

  useEffect(() => {
    onEnded.current = () => {
      if (repeat === 'one' && now) {
        const a = audio.current;
        if (a) {
          try {
            a.currentTime = 0;
          } catch (e) {}
          setPos(0);
          const p = a.play();
          if (p && p.catch) p.catch(() => {});
        }
        return;
      }
      if (!step(1)) setPlaying(false);
    };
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
    shuffle,
    repeat,
    clearCache,
    cacheMany,
    play,
    playWave,
    toggle,
    step,
    toggleShuffle,
    cycleRepeat,
    seek,
    toggleCache,
    playNext,
    toQueue,
    removeFromQueue,
    moveQueue,
    moveQueueTo,
    playFromQueue,
  };
}
