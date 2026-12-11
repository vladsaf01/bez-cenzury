// Библиотека целиком: база, догруженные треки, дубли, артисты.
import { useMemo } from 'react';
import { SEED_IDS } from '../data.js';
import { buildById, buildTracks, collectArtists, dedupeTracks, pinnedSet } from '../library.js';

export function useLibrary(extra) {
  // extra — треки, догруженные из базы; BASE лежит в constants.js.
  const tracks = useMemo(() => buildTracks(extra), [extra]);
  const unique = useMemo(() => dedupeTracks(tracks), [tracks]);
  // byId строится по всем: скрытый дубль из папки или лайков должен находиться.
  const byId = useMemo(() => buildById(tracks), [tracks]);
  const allArtists = useMemo(() => collectArtists(unique), [unique]);
  const pinned = useMemo(() => pinnedSet(unique), [unique]);
  const yandexCount = useMemo(() => SEED_IDS.filter((id) => byId.has(id)).length, [byId]);

  return { tracks, unique, byId, allArtists, pinned, yandexCount };
}
