import {jsxs as _jsxs, jsx as _jsx} from "react/jsx-runtime";// Экран-сборка: состояние, что показать, и связка модулей.
import { useEffect, useMemo, useRef, useState } from 'react';
import { EXTRA_KEY, NEWS_KEY, ORDERS_KEY, ORDER_TOPIC, RAND_KEY, RECENT } from './constants.js';
import { YANDEX_IDS, YANDEX_ALL } from './data.js';
import { parts, plural, randomInt, tracks } from './format.js';
import { readList, readTracks } from './storage.js';
import { emptyHint, pinOrder, screenTitle } from './library.js';
import { useBaseSync } from './hooks/useBaseSync.js';
import { useEdgeSwipe } from './hooks/useEdgeSwipe.js';
import { useFolders } from './hooks/useFolders.js';
import { useLikes } from './hooks/useLikes.js';
import { useLibrary } from './hooks/useLibrary.js';
import { useLocalMedia } from './hooks/useLocalMedia.js';
import { useLongPress } from './hooks/useLongPress.js';
import { usePagination } from './hooks/usePagination.js';
import { usePins } from './hooks/usePins.js';
import { usePlayer } from './hooks/usePlayer.js';
import { useVisible } from './hooks/useVisible.js';
import { shareFile, shareLink } from './share.js';
import { loadOverrides } from './meta.js';

loadOverrides();
import ArtistDirectory from './ui/ArtistDirectory.js';
import ArtistSheet from './ui/ArtistSheet.js';
import FolderSheet from './ui/FolderSheet.js';
import HomeScreen from './ui/HomeScreen.js';
import ListBar from './ui/ListBar.js';
import ListScreen from './ui/ListScreen.js';
import OrderSheet from './ui/OrderSheet.js';
import PlayerBar from './ui/PlayerBar.js';
import PlayerScreen from './ui/PlayerScreen.js';
import TrackList from './ui/TrackList.js';
import TrackSheet from './ui/TrackSheet.js';

// Заказы из сети: что попросил и когда. Старше шести часов не показываем.
const readOrders = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(ORDERS_KEY));
    if (!Array.isArray(raw)) return [];
    const edge = Date.now() - 6 * 3600 * 1000;
    return raw.filter((o) => o && typeof o.q === 'string' && o.at > edge).slice(0, 20);
  } catch (e) {
    return [];
  }
};

// После перезагрузки возвращаем туда, где были, а не на главную.
const LAST_KEY = 'bez-cenzury.screen.v1';
const readLastScreen = () => {
  const fallback = { screen: 'home', artist: null, folderId: null };
  try {
    const raw = JSON.parse(localStorage.getItem(LAST_KEY));
    if (!raw || typeof raw.screen !== 'string') return fallback;
    const artist = typeof raw.artist === 'string' && raw.artist ? raw.artist : null;
    const folderId = typeof raw.folderId === 'string' && raw.folderId ? raw.folderId : null;
    if (raw.screen === 'artist' && !artist) return fallback;
    if (raw.screen === 'folder' && !folderId) return fallback;
    return { screen: raw.screen, artist, folderId };
  } catch (e) {
    return fallback;
  }
};
const START = readLastScreen();

export default function App() {
  // Где мы и что открыто поверх экрана.
  const [screen, setScreen] = useState(START.screen);
  const [artist, setArtist] = useState(START.artist);
  const [query, setQuery] = useState('');
  const [folderId, setFolderId] = useState(START.folderId);
  const [folderMenu, setFolderMenu] = useState(false);
  const [menu, setMenu] = useState(null);
  const [notice, setNotice] = useState('');
  const [playerOpen, setPlayerOpen] = useState(false);
  const [fromRect, setFromRect] = useState(null);
  const [orderOpen, setOrderOpen] = useState(false);
  const [orders, setOrders] = useState(readOrders);
  const barCoverRef = useRef(null);
  // Исполнитель, из которого только что вышли: его строку поднимаем в верх списка.
  const backTo = useRef(null);

  // Данные, которые растут: догруженные из базы треки и «Что нового».
  const [extra, setExtra] = useState(() => readTracks(EXTRA_KEY));
  const [news, setNews] = useState(() => readList(NEWS_KEY));

  const saveScroll = () => {
    try {
      scrollPos.current.set(`${screen}|${query}|${artist}|${folderId}`, window.scrollY || 0);
    } catch (e) {}
  };

  const go = (name) => {
    saveScroll();
    setQuery('');
    setScreen(name);
    if (name === 'downloaded') refreshLocal();
  };

  const back = () => {
    saveScroll();
    setQuery('');
    if (screen === 'artist') {
      // Возвращаясь из исполнителя, ставим его строку в самый верх экрана.
      backTo.current = artist;
      setScreen('artists');
      setArtist(null);
      return;
    }
    setScreen('home');
    setArtist(null);
  };

  const openMenu = (t) => setMenu({ track: t, view: 'main' });

  // Поделиться: ссылка или сам файл через системный шит.
  const shareTrackLink = async (t) => {
    setMenu(null);
    const r = await shareLink(t);
    if (r === 'copy') setNotice('Ссылка на трек скопирована');
    else if (r === 'fail') setNotice('Не удалось поделиться ссылкой');
  };
  const shareTrackFile = async (t) => {
    setMenu(null);
    setNotice('Готовлю файл…');
    const r = await shareFile(t);
    if (r === 'download') setNotice('Файл сохранён в «Файлы»');
    else if (r === 'fail') setNotice('Не удалось взять файл — попробуй ещё раз');
    else setNotice('');
  };

  const library = useLibrary(extra);
  const { local, refreshLocal } = useLocalMedia();
  // Скачанное из сети тоже должно находиться по id: лайки и папки хранят только номер.
  const lib = useMemo(() => {
    if (!local.length) return library;
    const map = new Map(library.byId);
    for (const t of local) map.set(t[0], t);
    return { ...library, byId: map };
  }, [library, local]);
  const { likes, liked, toggleLike } = useLikes(YANDEX_IDS);
  const { folders, newFolder, renameFolder, deleteFolder, addToFolder, removeFromFolder } =
    useFolders(setNotice);
  // Закреплённые исполнители: список и порядок пользователь задаёт сам.
  const { pins, pinned, pin, unpin, move } = usePins(setNotice);
  const pinsShown = useMemo(() => pinOrder(lib.unique, pins), [lib.unique, pins]);
  const artistCounts = useMemo(() => new Map(lib.allArtists), [lib.allArtists]);
  const [artistMenu, setArtistMenu] = useState(null);

  // Запоминаем открытый экран: перезагрузка не должна выбрасывать на главную.
  useEffect(() => {
    try {
      localStorage.setItem(LAST_KEY, JSON.stringify({ screen, artist, folderId }));
    } catch (e) {}
  }, [screen, artist, folderId]);
  // Папку могли удалить, пока страница перезагружалась.
  useEffect(() => {
    if (screen === 'folder' && folderId && !folders.some((f) => f.id === folderId)) {
      setScreen('home');
      setFolderId(null);
    }
  }, [screen, folderId, folders]);

  // Плеер листает «следующий» по списку экрана, а создаётся раньше него.
  const visibleRef = useRef([]);
  const player = usePlayer({
    tracks: lib.unique,
    byId: lib.byId,
    visibleRef,
    onNotice: setNotice,
  });
  const { now, playing, cached, busyCache, idbOk, toggleCache } = player;

  // Ссылка вида #t=<id> открывает приложение сразу на этом треке.
  const linkOpened = useRef(false);
  useEffect(() => {
    if (linkOpened.current) return;
    const m = String(window.location.hash || '').match(/^#t=(\d+)/);
    if (!m) {
      linkOpened.current = true;
      return;
    }
    const t = lib.byId.get(m[1]);
    if (!t) return;
    linkOpened.current = true;
    player.play(t);
    try {
      window.history.replaceState(null, '', window.location.pathname + window.location.search);
    } catch (e) {}
  }, [lib.byId]);

  const view = useVisible({
    library: lib,
    screen,
    artist,
    query,
    likes,
    folders,
    folderId,
    cached,
    news,
    pins: pinsShown,
    local,
  });

  // Позиция прокрутки каждого списка: возвращаемся туда, где были.
  const scrollPos = useRef(new Map());
  useEffect(() => {
    // Вышли из исполнителя — его строка встаёт в верх экрана.
    const name = backTo.current;
    if (screen === 'artists' && name) {
      backTo.current = null;
      scrollPos.current.delete(view.listKey);
      const row = () => [...document.querySelectorAll('.arow')].find((el) => el.dataset.name === name);
      let tries = 0;
      const step = () => {
        const el = row();
        if (el) {
          el.scrollIntoView({ block: 'start' });
          // Список дорисовывается — доводим, пока строка не встанет ровно.
          // Отступ сверху задан в CSS (scroll-margin-top), его и держим.
          const margin = parseFloat(getComputedStyle(el).scrollMarginTop) || 0;
          if (Math.abs(el.getBoundingClientRect().top - margin) > 4 && tries++ < 12) setTimeout(step, 60);
          return;
        }
        if (tries++ < 60) setTimeout(step, 40);
      };
      setTimeout(step, 0);
      return;
    }
    const y = scrollPos.current.get(view.listKey) || 0;
    if (!y) {
      window.scrollTo(0, 0);
      return;
    }
    // Список дорисовывается порциями — доводим прокрутку, пока высота не позволит.
    const start = performance.now();
    const tick = () => {
      window.scrollTo(0, y);
      if (Math.abs(window.scrollY - y) <= 2) return;
      if (performance.now() - start > 4000) return;
      setTimeout(tick, 50);
    };
    requestAnimationFrame(tick);
  }, [view.listKey]);
  visibleRef.current = view.visible;

  const { shown, limit, loadMore, bottomRef, hasMore } = usePagination(view.visible, view.listKey);
  const press = useLongPress(openMenu);
  const swipe = useEdgeSwipe(back);

  // Догруженные треки запоминаем, чтобы показать «Что нового».
  const addNews = (ids) => setNews((prev) => [...new Set([...ids, ...prev])].slice(0, 200));
  const { syncing } = useBaseSync(extra, setExtra, setNotice, addNews);

  useEffect(() => {
    try {
      localStorage.setItem(NEWS_KEY, JSON.stringify(news));
    } catch (e) {}
  }, [news]);

  // Скачался трек — убираем его заказ из очереди, чтобы не висел зря.
  useEffect(() => {
    if (!orders.length || !local.length) return;
    const words = (q) => q.toLowerCase().split(/[^a-zа-я0-9]+/i).filter((w) => w.length > 2);
    const keep = orders.filter((o) => {
      const w = words(o.q);
      if (!w.length) return true;
      return !local.some((t) => {
        const text = `${t[1]} ${t[2]}`.toLowerCase();
        return w.every((x) => text.includes(x));
      });
    });
    if (keep.length === orders.length) return;
    setOrders(keep);
    try {
      localStorage.setItem(ORDERS_KEY, JSON.stringify(keep));
    } catch (e) {}
  }, [local, orders]);

  // Сообщения не должны висеть на экране вечно.
  useEffect(() => {
    if (!notice || syncing) return;
    const id = setTimeout(() => setNotice(''), 2600);
    return () => clearTimeout(id);
  }, [notice, syncing]);

  const cacheMB = player.cacheBytes ? Math.max(1, Math.round(player.cacheBytes / 1048576)) : 0;
  const folderName = (folders.find((f) => f.id === folderId) || {}).name || 'Папка';
  const title = screenTitle(screen, { artist, folderName });

  // Обложка полного плеера стартует из мини-плеера и вырастает на своё место.
  const openPlayer = () => {
    const r = barCoverRef.current ? barCoverRef.current.getBoundingClientRect() : null;
    setFromRect(r);
    setPlayerOpen(true);
  };

  const pick = (t) => {
    if (now && now[0] === t[0]) {
      player.toggle();
      return;
    }
    player.play(t);
  };

  const tapTrack = (t) => {
    if (t[4] === -1) {
      setNotice('Безцензурной версии этого трека нет');
      return;
    }
    if (press.wasLong()) return;
    pick(t);
  };

  const shuffle = () => {
    const pool = view.visible.length >= 3 ? view.visible : lib.unique;
    const recent = readList(RAND_KEY);
    let t = pool[randomInt(pool.length)];
    for (let i = 0; i < 40 && recent.includes(t[0]) && recent.length < pool.length; i++) {
      t = pool[randomInt(pool.length)];
    }
    try {
      localStorage.setItem(
        RAND_KEY,
        JSON.stringify([t[0], ...recent.filter((x) => x !== t[0])].slice(0, RECENT)),
      );
    } catch (e) {}
    if (now && now[0] === t[0] && pool.length > 1) {
      shuffle();
      return;
    }
    player.play(t);
  };

  const playAll = () => {
    const first = view.visible.find((t) => t[4] !== -1);
    if (first) player.play(first);
    else setNotice('здесь нечего играть');
  };

  const goArtist = (t) => {
    const names = parts(t[1]);
    if (names.length > 1) {
      setMenu({ track: t, view: 'artists' });
      return;
    }
    if (names[0]) {
      setArtist(names[0]);
      saveScroll();
      setScreen('artist');
      setQuery('');
      setMenu(null);
    }
  };

  const pickArtist = (name) => {
    saveScroll();
    setArtist(name);
    setScreen('artist');
    setQuery('');
    setMenu(null);
  };

  const likeFromMenu = (t) => {
    toggleLike(t[0]);
    setMenu(null);
  };

  // «Добавить в плейлист» → «Мне нравится»: только добавляет, не убирает.
  const addToLiked = (t) => {
    if (!liked.has(t[0])) toggleLike(t[0]);
    setNotice('Добавлено в «Мне нравится»');
    setMenu(null);
  };

  const addToFolderAndClose = (fid, t) => {
    addToFolder(fid, t[0]);
    const f = folders.find((x) => x.id === fid);
    setNotice(`Добавлено в «${f ? f.name : 'папку'}»`);
    setMenu(null);
  };

  const downloadFolder = () => {
    if (confirm(`Скачать ${view.visible.length} треков из «${folderName}»?`)) {
      player.cacheMany(view.visible);
    }
  };

  const clearDownloaded = () => {
    if (confirm('Убрать все скачанные треки с телефона?')) player.clearCache();
  };

  // Заказ уходит на ntfy.sh, оттуда его забирает задача на телефоне.
  const orderTrack = async (q) => {
    try {
      const res = await fetch(`https://ntfy.sh/${ORDER_TOPIC}`, {
        method: 'POST',
        headers: { 'Content-Type': 'text/plain' },
        body: q,
      });
      if (!res.ok) throw new Error('bad');
      const next = [{ q, at: Date.now() }, ...orders].slice(0, 20);
      setOrders(next);
      try {
        localStorage.setItem(ORDERS_KEY, JSON.stringify(next));
      } catch (e) {}
      setNotice('Заказ отправлен — трек появится в течение часа');
      return true;
    } catch (e) {
      setNotice('заказ не отправился — проверь сеть');
      return false;
    }
  };

  return (
    _jsxs('div', { className: "app", children: [
      screen === 'home' && (
        _jsx(HomeScreen, {
          likedCount: likes.length,
          yandexCount: lib.yandexCount,
          localCount: local.length,
          cachedCount: cached.size,
          cacheMB: cacheMB,
          newsCount: news.length,
          artistCount: lib.allArtists.length,
          trackCount: lib.unique.length,
          idbOk: idbOk,
          folders: folders,
          notice: notice,
          syncing: syncing,
          onShuffle: shuffle,
          onOpen: go,
          onOpenFolder: (id) => {
            setFolderId(id);
            go('folder');
          },
          onNewFolder: () => newFolder(null),
          onDismissNotice: () => setNotice(''),}
        )
      )

      , screen !== 'home' && (
        _jsxs(ListScreen, {
          title: title,
          count: 
            screen === 'artists'
              ? view.visibleArtists.first.length + view.visibleArtists.rest.length
              : view.visible.length
          ,
          query: query,
          onQuery: setQuery,
          placeholder: screen === 'artists' ? 'Найти исполнителя' : 'Исполнитель, трек или ссылка',
          onBack: back,
          onFolderMenu: screen === 'folder' ? () => setFolderMenu(true) : null,
          swipe: swipe,
 children: [
          screen !== 'artists' && view.visible.length > 0 && (
            _jsxs(ListBar, { count: view.visible.length, onPlayAll: playAll, children: [
              screen === 'folder' && (
                _jsx('button', { className: "ghost", onClick: downloadFolder, children: "Скачать"

                })
              )
              , screen === 'cached' && (
                _jsxs('button', { className: "ghost", onClick: clearDownloaded, children: ["Очистить"
                  , cacheMB ? ` · ${cacheMB} МБ` : ''
                ]})
              )
            ]})
          )

          , screen === 'yandex' && (
            _jsxs('button', { className: "openall", onClick: () => go('yandexall'), children: ["Весь плейлист · "
                 , YANDEX_ALL.length, " " , _jsx('span', { className: "chev", children: "›"})
            ]})
          )

          , screen === 'downloaded' && (
            _jsxs('button', { className: "openall", onClick: () => setOrderOpen(true), children: ["Новый заказ "
                , _jsx('span', { className: "chev", children: "›"})
            ]})
          )

          , screen === 'downloaded' && orders.length > 0 && (
            _jsxs('p', { className: "hint", children: ["В очереди: "  , orders.map((o) => o.q).join(' · ')]})
          )

          , screen === 'artist' && view.artistSplit && (
            _jsxs('p', { className: "hint", children: ["Всего "
               , tracks(view.artistSplit.solo + view.artistSplit.shared)
              , view.artistSplit.shared > 0
                ? `, из них ${view.artistSplit.shared} ${plural(
                    view.artistSplit.shared,
                    'совместный',
                    'совместных',
                    'совместных',
                  )} — напарники указаны рядом с названием, а трек можно открыть и послушать отсюда`
                : ' — все сольные'
            ]})
          )

          , screen === 'artists' && (
            _jsx(ArtistDirectory, {
              first: view.visibleArtists.first,
              rest: view.visibleArtists.rest,
              onPick: pickArtist,
              onLongPress: setArtistMenu,}
            )
          )

          , screen !== 'artists' && (
            _jsx(TrackList, {
              items: shown,
              now: now,
              playing: playing,
              liked: liked,
              cached: cached,
              busyCache: busyCache,
              idbOk: idbOk,
              yandexIds: YANDEX_IDS,
              yandexMarks: screen === 'yandexall',
              onTap: tapTrack,
              onDown: press.onDown,
              onUp: press.onUp,
              onContext: openMenu,
              onLike: (t) => toggleLike(t[0]),
              onCache: toggleCache,
              onMenu: openMenu,
              empty: emptyHint(screen),
              footer: 
                hasMore ? (
                  _jsxs('div', { ref: bottomRef, children: [
                    _jsx('button', { className: "loadmore", onClick: loadMore, children: "Показать ещё"

                    })
                    , _jsxs('p', { className: "hint", children: ["Открыто "
                       , shown.length, " из "  , view.visible.length
                    ]})
                  ]})
                ) : null
              ,}
            )
          )
        ]})
      )

      , notice && screen !== 'home' && !player.error && (
        _jsx('p', { className: "toast notice-toast" , onClick: () => setNotice(''), children: 
          notice
        })
      )

      , player.error && (
        _jsx('p', { className: "toast", onClick: player.clearError, children: 
          player.error
        })
      )

      , now && (
        _jsx(PlayerBar, {
          track: now,
          playing: playing,
          loading: player.loading,
          fromCache: player.fromCache,
          coverRef: barCoverRef,
          onOpen: openPlayer,
          onToggle: player.toggle,
          onNext: () => player.step(1),}
        )
      )

      , now && playerOpen && (
        _jsx(PlayerScreen, {
          track: now,
          from: fromRect,
          playing: playing,
          loading: player.loading,
          pos: player.pos,
          dur: player.dur,
          queueCount: player.queue.length,
          liked: liked.has(now[0]),
          cached: cached.has(now[0]),
          cacheBusy: busyCache.has(now[0]),
          idbOk: idbOk,
          onClose: () => {
            setPlayerOpen(false);
            setFromRect(null);
          },
          onMenu: () => openMenu(now),
          onSeek: player.seek,
          onPrev: () => player.step(-1),
          onNext: () => player.step(1),
          onToggle: player.toggle,
          onLike: () => toggleLike(now[0]),
          onCache: () => toggleCache(now),}
        )
      )

      , orderOpen && _jsx(OrderSheet, { onClose: () => setOrderOpen(false), onOrder: orderTrack,} )

      , folderMenu && screen === 'folder' && (
        _jsx(FolderSheet, {
          name: folderName,
          count: view.visible.length,
          onClose: () => setFolderMenu(false),
          onRename: () => {
            const name = prompt('Название папки', folderName);
            if (name !== null) renameFolder(folderId, name);
            setFolderMenu(false);
          },
          onDelete: () => {
            if (confirm(`Удалить папку «${folderName}»? Треки останутся в коллекции.`)) {
              deleteFolder(folderId);
              setFolderMenu(false);
              setFolderId(null);
              setScreen('home');
            } else {
              setFolderMenu(false);
            }
          },}
        )
      )

      , artistMenu && (
        _jsx(ArtistSheet, {
          name: artistMenu,
          count: artistCounts.get(artistMenu) || 0,
          pinned: pinned.has(artistMenu),
          pos: pinsShown.indexOf(artistMenu),
          total: pinsShown.length,
          onClose: () => setArtistMenu(null),
          onPin: () => {
            pin(artistMenu);
            setArtistMenu(null);
          },
          onUnpin: () => {
            unpin(artistMenu);
            setArtistMenu(null);
          },
          onUp: () => move(artistMenu, -1),
          onDown: () => move(artistMenu, 1),
          onOpen: () => {
            const name = artistMenu;
            setArtistMenu(null);
            pickArtist(name);
          },}
        )
      )

      , menu && (
        _jsx(TrackSheet, {
          track: menu.track,
          view: menu.view,
          liked: liked.has(menu.track[0]),
          folders: folders,
          screen: screen,
          folderName: folderName,
          onView: (v) => setMenu({ ...menu, view: v }),
          onClose: () => setMenu(null),
          onPlayNext: (t) => {
            player.playNext(t);
            setMenu(null);
          },
          onToQueue: (t) => {
            player.toQueue(t);
            setMenu(null);
          },
          onGoArtist: goArtist,
          onPickArtist: pickArtist,
          onToggleLike: likeFromMenu,
          onShareLink: shareTrackLink,
          onShareFile: shareTrackFile,
          onAddToLiked: addToLiked,
          onAddToFolder: addToFolderAndClose,
          onNewFolder: (t) => {
            newFolder(t[0]);
            setMenu(null);
          },
          onRemoveFromFolder: (t) => {
            removeFromFolder(folderId, t[0]);
            setMenu(null);
          },}
        )
      )
    ]})
  );
}
