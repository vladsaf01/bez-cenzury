// Что показать на текущем экране: список, разбивка артиста, порядок исполнителей и поиск.
import { useMemo } from 'react';
import { SEED_IDS, YANDEX_ALL } from '../data.js';
import {
  artistTopTracks,
  orderArtists,
  pickVisible,
  searchLibrary,
  similarArtists,
  splitArtist,
} from '../library.js';

export function useVisible({ library, screen, artist, query, likes, dislikes = [], history = [], historyMode = 'recent', folders, folderId, cached, news, pins = [], local = [], artistSort = 'base' }) {
  const { unique, byId, allArtists } = library;

  // Системные папки («Мне нравится», «Недавно слушал», «Мне не нравится») ищутся наравне со своими.
  const searchFolders = useMemo(
    () => [
      { id: 'sys:liked', kind: 'liked', name: 'Мне нравится', icon: '♥', color: '#ff3b5c', count: likes.length },
      { id: 'sys:history', kind: 'history', name: 'Недавно слушал', icon: '🕘', color: '#ff9500', count: history.length },
      { id: 'sys:disliked', kind: 'disliked', name: 'Мне не нравится', icon: '👎', color: '#8e8e93', count: dislikes.length },
      ...folders.map((f) => ({
        id: f.id,
        kind: 'folder',
        name: f.name,
        icon: f.emoji || '📁',
        color: '#7c3aed',
        count: f.ids.length,
      })),
    ],
    [folders, likes.length, history.length, dislikes.length],
  );

  // Скачанные из сети треки тоже должны находиться поиском.
  const trackPool = useMemo(() => {
    if (!local.length) return unique;
    const seen = new Set(unique.map((t) => t[0]));
    const extra = local.filter((t) => !seen.has(t[0]));
    return extra.length ? [...unique, ...extra] : unique;
  }, [unique, local]);

  const search = useMemo(
    () => searchLibrary({ tracks: trackPool, artists: allArtists, folders: searchFolders, query, byId }),
    [trackPool, allArtists, searchFolders, query, byId],
  );
  const searching = !!(search && search.active);

  const baseVisible = useMemo(
    () =>
      pickVisible({
        screen,
        likes,
        byId,
        seedIds: SEED_IDS,
        folders,
        folderId,
        cached,
        artist,
        query: searching ? '' : query,
        tracks: unique,
        newsIds: news,
        yandexAll: YANDEX_ALL,
        local,
        dislikes,
        history,
        historyMode,
        artistSort,
      }),
    [screen, likes, dislikes, history, historyMode, byId, folders, folderId, cached, artist, searching, query, unique, news, local, artistSort],
  );

  const artistSplit = useMemo(
    () => (screen === 'artist' && artist ? splitArtist(unique, artist) : null),
    [screen, artist, unique],
  );
  const visibleArtists = useMemo(() => orderArtists(allArtists, searching ? '' : query, pins), [allArtists, searching, query, pins]);

  const artistNames = useMemo(() => new Set(allArtists.map(([n]) => n)), [allArtists]);
  const artistSimilar = useMemo(
    () => (screen === 'artist' && artist ? similarArtists(unique, artist, artistNames) : []),
    [screen, artist, unique, artistNames],
  );
  const artistTop = useMemo(
    () => (screen === 'artist' && artist ? artistTopTracks({ tracks: unique, byId, history, artist }) : []),
    [screen, artist, unique, byId, history],
  );

  // На экране исполнителя треки из «Часто слушаю» не дублируем в основном списке.
  const visible = useMemo(() => {
    if (screen === 'artist' && artistTop.length) {
      const topIds = new Set(artistTop.map((t) => t[0]));
      return baseVisible.filter((t) => !topIds.has(t[0]));
    }
    return baseVisible;
  }, [baseVisible, screen, artistTop]);

  // Смена экрана, поиска или сортировки начинает список заново.
  const listKey = `${screen}|${query}|${artist}|${folderId}${screen === 'history' ? `|${historyMode}` : ''}${screen === 'artist' ? `|${artistSort}` : ''}`;

  return { visible, artistSplit, artistSimilar, artistTop, visibleArtists, listKey, search };
}
