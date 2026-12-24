import {jsxs as _jsxs, jsx as _jsx, Fragment as _Fragment} from "react/jsx-runtime";// Экран-сборка: состояние, что показать, и связка модулей.
import { useEffect, useMemo, useRef, useState } from 'react';
import { ARTIST_SORT_KEY, EXTRA_KEY, NEWS_KEY, ORDERS_KEY, ORDER_TOPIC } from './constants.js';
import { SEED_IDS, YANDEX_IDS, YANDEX_ALL } from './data.js';
import { letter, parts, plural, tracks } from './format.js';
import { readList, readTracks } from './storage.js';
import { collectArtists, dedupeTracks, emptyHint, pinOrder, screenTitle, similarArtists } from './library.js';
import { useBaseSync } from './hooks/useBaseSync.js';
import { useEdgeSwipe } from './hooks/useEdgeSwipe.js';
import { useFolders } from './hooks/useFolders.js';
import { useHistory } from './hooks/useHistory.js';
import { useLikes } from './hooks/useLikes.js';
import { useLibrary } from './hooks/useLibrary.js';
import { useLocalMedia } from './hooks/useLocalMedia.js';
import { useLongPress } from './hooks/useLongPress.js';
import { usePagination } from './hooks/usePagination.js';
import { usePins } from './hooks/usePins.js';
import { usePlayer } from './hooks/usePlayer.js';
import { useSearches } from './hooks/useSearches.js';
import { useVisible } from './hooks/useVisible.js';
import { tileFor } from './cover.js';
import { shareFile, shareLink } from './share.js';
import { loadOverrides } from './meta.js';

loadOverrides();
import ArtistDirectory from './ui/ArtistDirectory.js';
import AuthScreen from './ui/AuthScreen.js';
import BottomNav from './ui/BottomNav.js';
import Chips from './ui/Chips.js';
import ArtistSheet from './ui/ArtistSheet.js';
import FolderSheet from './ui/FolderSheet.js';
import FolderEditSheet from './ui/FolderEditSheet.js';
import LikeFolderMenu from './ui/LikeFolderMenu.js';
import HomeScreen from './ui/HomeScreen.js';
import ListBar from './ui/ListBar.js';
import ListScreen from './ui/ListScreen.js';
import OrderSheet from './ui/OrderSheet.js';
import PlayerBar from './ui/PlayerBar.js';
import PlayerScreen from './ui/PlayerScreen.js';
import SearchResults from './ui/SearchResults.js';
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

// Сортировка треков на экране исполнителя помнится между открытиями.
const readArtistSort = () => {
  try {
    return localStorage.getItem(ARTIST_SORT_KEY) === 'alpha' ? 'alpha' : 'base';
  } catch (e) {
    return 'base';
  }
};

export default function App() {
  // Где мы и что открыто поверх экрана.
  const [screen, setScreen] = useState(START.screen);
  const [artist, setArtist] = useState(START.artist);
  const [query, setQuery] = useState('');
  const [folderId, setFolderId] = useState(START.folderId);
  const [folderMenu, setFolderMenu] = useState(false);
  const [folderEdit, setFolderEdit] = useState(null);
  const [likeMenu, setLikeMenu] = useState(null);
  const [historyMode, setHistoryMode] = useState('recent');
  const [artistSort, setArtistSort] = useState(readArtistSort);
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
    const localIds = new Set(local.map((t) => t[0]));
    const map = new Map(library.byId);
    for (const t of local) map.set(t[0], t);
    const unique = dedupeTracks([...library.unique.filter((t) => !localIds.has(t[0])), ...local]);
    const allArtists = collectArtists(unique);
    return { ...library, unique, byId: map, allArtists };
  }, [library, local]);
  const { likes, liked, dislikes, disliked, toggleLike, toggleDislike } = useLikes(YANDEX_IDS);
  const { folders, newFolder, renameFolder, deleteFolder, addToFolder, removeFromFolder } =
    useFolders(setNotice);
  // Закреплённые исполнители: список и порядок пользователь задаёт сам.
  const { pins, pinned, pin, unpin, move } = usePins(setNotice);
  const { history, recordPlay } = useHistory();
  const { searches, addSearch, clearSearches } = useSearches();
  const pinsShown = useMemo(() => pinOrder(lib.unique, pins), [lib.unique, pins]);
  const artistCounts = useMemo(() => new Map(lib.allArtists), [lib.allArtists]);
  const [artistMenu, setArtistMenu] = useState(null);

  useEffect(() => {
    try {
      localStorage.setItem(ARTIST_SORT_KEY, artistSort);
    } catch (e) {}
  }, [artistSort]);

  // Запоминаем открытый экран: перезагрузка не должна выбрасывать на главную.
  useEffect(() => {
    try {
      localStorage.setItem(LAST_KEY, JSON.stringify({ screen, artist, folderId }));
    } catch (e) {}
  }, [screen, artist, folderId]);
  // Ввод в поиске записывается в последние запросы после короткой паузы.
  useEffect(() => {
    if (screen === 'home') return;
    const q = query.trim();
    if (q.length < 2) return;
    const id = setTimeout(() => addSearch(q), 900);
    return () => clearTimeout(id);
  }, [query, screen, addSearch]);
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
    disliked,
    onPlayStart: recordPlay,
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
    dislikes,
    history,
    historyMode,
    folders,
    folderId,
    cached,
    news,
    pins: pinsShown,
    local,
    artistSort,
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
  visibleRef.current = screen === 'artist' ? [...view.artistTop, ...view.visible] : view.visible;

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

  // «Что нового» — это все треки, когда-либо догруженные синхронизацией.
  // Если список новостей в localStorage обнулился или обрезался, возвращаем
  // в него id из extra: так счётчик не тает без причины. Заодно убираем id,
  // для которых нет метаданных (иначе счётчик больше числа видимых треков).
  useEffect(() => {
    if (!extra.length) return;
    setNews((prev) => {
      const next = [...new Set([...prev, ...extra.map((t) => t[0])])]
        .filter((id) => lib.byId.has(String(id)))
        .slice(0, 200);
      return next.length === prev.length ? prev : next;
    });
  }, [extra, lib.byId]);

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
  const currentFolder = folders.find((f) => f.id === folderId) || null;
  const folderName = (currentFolder || {}).name || 'Папка';
  const title = screenTitle(screen, { artist, folderName });
  const searching = !!(view.search && view.search.active);

  // Недавние треки для главной: только реальные записи истории.
  const recentTracks = useMemo(
    () => history.map((h) => lib.byId.get(h.id)).filter(Boolean).slice(0, 5),
    [history, lib.byId],
  );

  // Реальные обложки для карточек главной: «Моя волна» и плитки коллекции.
  const coverSets = useMemo(() => {
    const spread = (list, n) => {
      if (!list.length) return [];
      if (list.length <= n) return list.slice();
      const out = [];
      for (let i = 0; i < n; i++) out.push(list[Math.floor((i * list.length) / n)]);
      return out;
    };
    const uniq = (arr) => {
      const seen = new Set();
      const out = [];
      for (const t of arr) {
        if (!t || !t[0] || seen.has(t[0])) continue;
        seen.add(t[0]);
        out.push(t);
      }
      return out;
    };
    const playable = lib.unique.filter((t) => t[4] !== -1);
    const likedTracks = uniq(likes.map((id) => lib.byId.get(id)));
    const dislikedTracks = uniq(dislikes.map((id) => lib.byId.get(id)));
    const historyTracks = uniq(history.map((h) => lib.byId.get(h.id)));
    const yandexTracks = uniq(SEED_IDS.map((id) => lib.byId.get(id)));
    const cachedTracks = uniq([...cached].map((id) => lib.byId.get(id)).concat(local));
    const artistTracks = [];
    const seenArtist = new Set();
    for (const t of playable) {
      const first = parts(t[1])[0];
      if (!first || seenArtist.has(first)) continue;
      seenArtist.add(first);
      artistTracks.push(t);
      if (artistTracks.length >= 4) break;
    }
    const folderCovers = {};
    for (const f of folders) {
      folderCovers[f.id] = spread(
        uniq(f.ids.map((id) => lib.byId.get(id)).filter((t) => t && t[4] !== -1)),
        4,
      );
    }
    return {
      wave: spread(playable, 3),
      likedWave: spread(likedTracks.filter((t) => t[4] !== -1), 3),
      liked: spread(likedTracks, 4),
      disliked: spread(dislikedTracks, 4),
      history: spread(historyTracks, 4),
      yandex: spread(yandexTracks, 4),
      cached: spread(cachedTracks, 4),
      downloaded: spread(uniq(local), 4),
      artists: artistTracks,
      all: spread(playable, 4),
      folders: folderCovers,
    };
  }, [lib.unique, lib.byId, likes, dislikes, history, cached, local, folders]);

  // Порядок в меню долгого нажатия: стандартные, «Мне нравится», затем свои.
  const likeFolderItems = useMemo(() => {
    const likedFolder = { id: 'sys:liked-folder', name: 'Мне нравится', emoji: '💜', liked: true, ids: likes };
    const builtins = folders.filter((f) => f.builtin);
    const users = folders.filter((f) => !f.builtin);
    return [...builtins, likedFolder, ...users];
  }, [folders, likes]);

  // Шапка экрана исполнителя: аватар и имя вместо длинного пояснения.
  const artistHeader =
    screen === 'artist' && artist ? (
      _jsxs('div', { className: "artist-hero", children: [
        _jsx('span', { className: "artist-hero-av", style: { background: tileFor(artist) }, 'aria-hidden': "true", children: 
          letter(artist)
        })
        , _jsxs('div', { className: "artist-hero-txt", children: [
          _jsx('div', { className: "artist-hero-name", children: artist})
          , view.artistSplit && (
            _jsxs('div', { className: "artist-hero-sub", children: [
              tracks(view.artistSplit.solo + view.artistSplit.shared)
              , view.artistSplit.shared > 0
                ? ` · ${view.artistSplit.shared} ${plural(
                    view.artistSplit.shared,
                    'совместный',
                    'совместных',
                    'совместных',
                  )}`
                : ' · все сольные'
            ]})
          )
        ]})
      ]})
    ) : null;

  // Категории библиотеки: те же разделы, что и на главной, с подсветкой текущего.
  const libraryChips = (
    _jsx(Chips, {
      glass: true,
      items: [
        { key: 'all', label: 'Все треки', active: screen === 'all', onClick: () => go('all') },
        { key: 'liked', label: 'Мне нравится', active: screen === 'liked', onClick: () => go('liked') },
        { key: 'history', label: 'Недавно', active: screen === 'history', onClick: () => go('history') },
        { key: 'cached', label: 'Скачано', active: screen === 'cached', onClick: () => go('cached') },
        {
          key: 'yandex',
          label: 'Яндекс Музыка',
          active: screen === 'yandex' || screen === 'yandexall',
          onClick: () => go('yandex'),
        },
        {
          key: 'artists',
          label: 'Исполнители',
          active: screen === 'artists' || screen === 'artist',
          onClick: () => go('artists'),
        },
      ],}
    )
  );
  const LIB_SCREENS = ['all', 'liked', 'history', 'cached', 'yandex', 'yandexall', 'artists', 'artist', 'news', 'disliked', 'folder'];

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
    // Верхняя «Моя волна»: случайный порядок из всех играбельных треков, кроме дизлайкнутых.
    const pool = lib.unique.filter((t) => t[4] !== -1 && !disliked.has(t[0]));
    if (!pool.length) {
      setNotice('Нет доступных треков — проверь «Мне не нравится»');
      return;
    }
    player.playWave(pool);
  };

  const shuffleLiked = () => {
    // Нижняя «Моя волна»: только «Мне нравится», снимок на момент запуска.
    const pool = likes
      .map((id) => lib.byId.get(id))
      .filter((t) => t && t[4] !== -1 && !disliked.has(t[0]));
    if (!pool.length) {
      setNotice(
        likes.length
          ? 'В «Мне нравится» нет доступных треков'
          : 'В «Мне нравится» пока пусто — жми сердечко у трека',
      );
      return;
    }
    player.playWave(pool);
  };

  // «Моя волна по треку»: снимок похожих треков по базе, начиная с текущего.
  const waveByTrack = (t) => {
    if (!t) return;
    const known = new Set(lib.allArtists.map(([n]) => n));
    const names = parts(t[1]);
    const artists = new Set(names);
    for (const name of names) {
      for (const [sim] of similarArtists(lib.unique, name, known)) artists.add(sim);
    }
    const eligible = (x) => x && x[4] !== -1 && !disliked.has(x[0]);
    const seedOk = eligible(t);
    let pool = lib.unique.filter(
      (x) => eligible(x) && parts(x[1]).some((a) => artists.has(a)),
    );
    if (seedOk && !pool.some((x) => x[0] === t[0])) pool = [t, ...pool];
    if (pool.length <= 1 && seedOk) {
      setNotice('Похожих треков не нашлось — в волне только этот трек');
      return;
    }
    if (!pool.length) {
      setNotice('Похожих треков не нашлось');
      return;
    }
    const seedId = seedOk ? t[0] : null;
    player.playWave(pool, seedId);
  };

  const waveByTrackFromMenu = (t) => {
    waveByTrack(t);
    setMenu(null);
  };

  const playAll = () => {
    const pool = screen === 'artist' ? [...view.artistTop, ...view.visible] : view.visible;
    const first = pool.find((t) => t[4] !== -1);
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
      setPlayerOpen(false);
      setFromRect(null);
    }
  };

  const pickArtist = (name) => {
    saveScroll();
    setArtist(name);
    setScreen('artist');
    setQuery('');
    setMenu(null);
    setPlayerOpen(false);
    setFromRect(null);
  };

  const artistFromPlayer = (t) => {
    const names = parts(t[1]);
    if (!names.length) return;
    if (names.length > 1) {
      setMenu({ track: t, view: 'artists' });
      return;
    }
    pickArtist(names[0]);
  };

  const commitSearch = (value) => {
    const q = String(value == null ? query : value).trim();
    if (q.length >= 2) addSearch(q);
  };

  const pickRecent = (text) => {
    setQuery(text);
    commitSearch(text);
  };

  const openSearchFolder = (f) => {
    if (f.kind === 'folder') {
      setFolderId(f.id);
      go('folder');
    } else {
      go(f.kind);
    }
  };

  const likeFromMenu = (t) => {
    toggleLike(t[0]);
    setMenu(null);
  };

  const dislikeFromMenu = (t) => {
    toggleDislike(t[0]);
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
    setNotice(`Добавлено в «${f ? `${f.emoji || '📁'} ${f.name}` : 'папку'}»`);
    setMenu(null);
  };

  const openLikeFolders = (t) => setLikeMenu(t);

  const pickLikeFolder = (f) => {
    const t = likeMenu;
    if (!t) return;
    if (f.liked) {
      const had = liked.has(t[0]);
      toggleLike(t[0]);
      setNotice(had ? 'Убрано из «Мне нравится»' : 'Добавлено в «Мне нравится»');
    } else {
      const folder = folders.find((x) => x.id === f.id);
      if (folder) {
        if (folder.ids.includes(t[0])) {
          removeFromFolder(folder.id, t[0]);
          setNotice(`Убрано из «${folder.emoji || '📁'} ${folder.name}»`);
        } else {
          addToFolder(folder.id, t[0]);
          setNotice(`Добавлено в «${folder.emoji || '📁'} ${folder.name}»`);
        }
      }
    }
    setLikeMenu(null);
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
    _jsxs('div', { className: `app${now ? ' hasbar' : ''}`, children: [
      screen === 'account' && _jsx(AuthScreen, { onBack: back,} )

      , screen === 'home' && (
        _jsx(HomeScreen, {
          likedCount: likes.length,
          dislikedCount: dislikes.length,
          historyCount: history.length,
          yandexCount: lib.yandexCount,
          localCount: local.length,
          cachedCount: cached.size,
          cacheMB: cacheMB,
          newsCount: news.length,
          recentTracks: recentTracks,
          waveCovers: coverSets.wave,
          likedCovers: coverSets.likedWave,
          coverSets: coverSets,
          onPlayTrack: tapTrack,
          artistCount: lib.allArtists.length,
          trackCount: lib.unique.length,
          idbOk: idbOk,
          folders: folders,
          notice: notice,
          syncing: syncing,
          onShuffle: shuffle,
          onShuffleLiked: shuffleLiked,
          onOpen: go,
          onOpenFolder: (id) => {
            setFolderId(id);
            go('folder');
          },
          onNewFolder: () => setFolderEdit({ mode: 'new', trackId: null }),
          onDismissNotice: () => setNotice(''),}
        )
      )

      , screen !== 'home' && screen !== 'account' && (
        _jsx(ListScreen, {
          title: title,
          count: 
            searching
              ? view.search.short
                ? 0
                : view.search.tracks.length + view.search.artists.length + view.search.folders.length
              : screen === 'artists'
                ? view.visibleArtists.first.length + view.visibleArtists.rest.length
                : screen === 'artist'
                  ? view.visible.length + view.artistTop.length
                  : view.visible.length
          ,
          query: query,
          onQuery: setQuery,
          placeholder: screen === 'artists' ? 'Найти исполнителя' : 'Исполнитель, трек или ссылка',
          onBack: back,
          onFolderMenu: screen === 'folder' && currentFolder && !currentFolder.builtin ? () => setFolderMenu(true) : null,
          onCommit: commitSearch,
          recents: searches,
          onPickRecent: pickRecent,
          onClearRecents: clearSearches,
          chips: !searching && LIB_SCREENS.includes(screen) ? libraryChips : null,
          header: !searching ? artistHeader : null,
          swipe: swipe,
 children: 
          searching ? (
            _jsx(SearchResults, {
              search: view.search,
              query: query,
              now: now,
              playing: playing,
              liked: liked,
              cached: cached,
              busyCache: busyCache,
              idbOk: idbOk,
              yandexIds: YANDEX_IDS,
              onTapTrack: (t) => {
                commitSearch(query);
                tapTrack(t);
              },
              onDown: press.onDown,
              onUp: press.onUp,
              onContext: openMenu,
              onLike: (t) => toggleLike(t[0]),
              onLikeLongPress: openLikeFolders,
              onCache: toggleCache,
              onMenu: openMenu,
              onPickArtist: (name) => {
                commitSearch(query);
                pickArtist(name);
              },
              onOpenFolder: (f) => {
                commitSearch(query);
                openSearchFolder(f);
              },}
            )
          ) : (
            _jsxs(_Fragment, { children: [
          screen !== 'artists' && view.visible.length > 0 && (
            _jsxs(ListBar, {
              count: screen === 'artist' ? view.visible.length + view.artistTop.length : view.visible.length,
              onPlayAll: playAll,
 children: [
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

          , screen === 'artist' && view.artistTop.length > 0 && (
            _jsxs('section', { children: [
              _jsx('div', { className: "group", children: "Часто слушаю" })
              , _jsx(TrackList, {
                items: view.artistTop,
                now: now,
                playing: playing,
                liked: liked,
                cached: cached,
                busyCache: busyCache,
                idbOk: idbOk,
                yandexIds: YANDEX_IDS,
                yandexMarks: false,
                onTap: tapTrack,
                onDown: press.onDown,
                onUp: press.onUp,
                onContext: openMenu,
                onLike: (t) => toggleLike(t[0]),
                onLikeLongPress: openLikeFolders,
                onCache: toggleCache,
                onMenu: openMenu,
                empty: "",}
              )
            ]})
          )

          , screen === 'artist' && view.visible.length > 1 && (
            _jsxs('div', { className: "seg", role: "tablist", 'aria-label': "Сортировка треков" , children: [
              _jsx('button', {
                className: `seg-btn${artistSort === 'base' ? ' on' : ''}`,
                role: "tab",
                'aria-selected': artistSort === 'base',
                onClick: () => setArtistSort('base'),
 children: "Как в базе"

              })
              , _jsx('button', {
                className: `seg-btn${artistSort === 'alpha' ? ' on' : ''}`,
                role: "tab",
                'aria-selected': artistSort === 'alpha',
                onClick: () => setArtistSort('alpha'),
 children: "По алфавиту"

              })
            ]})
          )

          , screen === 'history' && (
            _jsxs('div', { className: "seg", role: "tablist", 'aria-label': "Сортировка истории" , children: [
              _jsx('button', {
                className: `seg-btn${historyMode === 'recent' ? ' on' : ''}`,
                role: "tab",
                'aria-selected': historyMode === 'recent',
                onClick: () => setHistoryMode('recent'),
 children: "Недавно"

              })
              , _jsx('button', {
                className: `seg-btn${historyMode === 'frequent' ? ' on' : ''}`,
                role: "tab",
                'aria-selected': historyMode === 'frequent',
                onClick: () => setHistoryMode('frequent'),
 children: "Часто слушаю"

              })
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
              onLikeLongPress: openLikeFolders,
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

          , screen === 'artist' && view.artistSimilar.length > 0 && (
            _jsxs('section', { children: [
              _jsx('div', { className: "group", children: "Похожие исполнители" })
              , view.artistSimilar.map(([name, count]) => (
                _jsxs('button', { className: "arow", onClick: () => pickArtist(name), children: [
                  _jsx('span', { className: "atile", style: { background: tileFor(name) }, children: 
                    letter(name)
                  })
                  , _jsx('span', { className: "aname", children: name})
                  , _jsx('span', { className: "acount", children: count})
                ]}, name)
              ))
            ]})
          )
            ]})
          )
        })
      )

      , notice && screen !== 'home' && screen !== 'account' && !player.error && (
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
          pos: player.pos,
          dur: player.dur,
          coverRef: barCoverRef,
          onOpen: openPlayer,
          onToggle: player.toggle,
          onNext: () => player.step(1),}
        )
      )

      , _jsx(BottomNav, { screen: screen, onOpen: go,} )

      , now && playerOpen && (
        _jsx(PlayerScreen, {
          track: now,
          from: fromRect,
          playing: playing,
          loading: player.loading,
          pos: player.pos,
          dur: player.dur,
          queueCount: player.queue.length,
          queueItems: player.queue.map((id, index) => ({ id, index, track: lib.byId.get(id) })),
          liked: liked.has(now[0]),
          disliked: disliked.has(now[0]),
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
          shuffle: player.shuffle,
          repeat: player.repeat,
          onToggleShuffle: player.toggleShuffle,
          onCycleRepeat: player.cycleRepeat,
          onLike: () => toggleLike(now[0]),
          onLikeLongPress: openLikeFolders,
          onDislike: () => toggleDislike(now[0]),
          onCache: () => toggleCache(now),
          onArtist: artistFromPlayer,
          onTrackWave: waveByTrack,
          onQueueRemove: player.removeFromQueue,
          onQueueMove: player.moveQueue,
          onQueueMoveTo: player.moveQueueTo,
          onQueueSelect: player.playFromQueue,}
        )
      )

      , orderOpen && _jsx(OrderSheet, { onClose: () => setOrderOpen(false), onOrder: orderTrack,} )

      , folderMenu && screen === 'folder' && currentFolder && !currentFolder.builtin && (
        _jsx(FolderSheet, {
          name: currentFolder.name,
          emoji: currentFolder.emoji,
          count: view.visible.length,
          onClose: () => setFolderMenu(false),
          onEdit: () => {
            setFolderMenu(false);
            setFolderEdit({
              mode: 'edit',
              folderId: currentFolder.id,
              name: currentFolder.name,
              emoji: currentFolder.emoji,
            });
          },
          onDelete: () => {
            if (confirm(`Удалить папку «${currentFolder.emoji || '📁'} ${currentFolder.name}»? Треки останутся в коллекции.`)) {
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

      , folderEdit && (
        _jsx(FolderEditSheet, {
          title: folderEdit.mode === 'edit' ? 'Изменить папку' : 'Новая папка',
          submitLabel: folderEdit.mode === 'edit' ? 'Сохранить' : 'Создать',
          initialName: folderEdit.name || '',
          initialEmoji: folderEdit.emoji || '🔥',
          onClose: () => setFolderEdit(null),
          onSubmit: (name, emoji) => {
            if (folderEdit.mode === 'edit') renameFolder(folderEdit.folderId, name, emoji);
            else newFolder(name, emoji, folderEdit.trackId || null);
            setFolderEdit(null);
          },}
        )
      )

      , likeMenu && (
        _jsx(LikeFolderMenu, {
          track: likeMenu,
          folders: likeFolderItems,
          liked: liked.has(likeMenu[0]),
          onPick: pickLikeFolder,
          onClose: () => setLikeMenu(null),}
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
          disliked: disliked.has(menu.track[0]),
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
          onTrackWave: waveByTrackFromMenu,
          onGoArtist: goArtist,
          onPickArtist: pickArtist,
          onToggleLike: likeFromMenu,
          onToggleDislike: dislikeFromMenu,
          onShareLink: shareTrackLink,
          onShareFile: shareTrackFile,
          onAddToLiked: addToLiked,
          onAddToFolder: addToFolderAndClose,
          onNewFolder: (t) => {
            setMenu(null);
            setFolderEdit({ mode: 'new', trackId: t[0] });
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
