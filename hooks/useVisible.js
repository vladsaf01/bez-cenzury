// Что показать на текущем экране: список, разбивка артиста, порядок исполнителей.
import { useMemo } from 'react';
import { SEED_IDS, YANDEX_ALL } from '../data.js';
import { orderArtists, pickVisible, splitArtist } from '../library.js';

export function useVisible({ library, screen, artist, query, likes, folders, folderId, cached, news, local = [] }) {
  const { unique, byId, allArtists, pinned } = library;

  const visible = useMemo(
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
        query,
        tracks: unique,
        newsIds: news,
        yandexAll: YANDEX_ALL,
        local,
      }),
    [screen, likes, byId, folders, folderId, cached, artist, query, unique, news, local],
  );

  const artistSplit = useMemo(
    () => (screen === 'artist' && artist ? splitArtist(unique, artist) : null),
    [screen, artist, unique],
  );
  const visibleArtists = useMemo(() => orderArtists(allArtists, query, pinned), [allArtists, query, pinned]);

  // Смена экрана или поиска начинает список заново.
  const listKey = `${screen}|${query}|${artist}|${folderId}`;

  return { visible, artistSplit, visibleArtists, listKey };
}
