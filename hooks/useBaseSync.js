// Догрузка новинок из общей базы F_ckCensor — не чаще раза в 6 часов.
import { useEffect, useRef, useState } from 'react';
import { BASE, MAX_NEW_PER_RUN, SYNC_EVERY, UPDATE_KEY } from '../constants.js';
import { plural } from '../format.js';
import { saveTracks } from '../storage.js';
import { fetchStorageMap } from '../base.js';
import { readTrackMeta } from '../meta.js';

export function useBaseSync(extra, setExtra, onNotice, onAdded) {
  const [syncing, setSyncing] = useState(false);
  const syncStarted = useRef(false);

  const syncBase = async (force) => {
    if (syncStarted.current && !force) return;
    syncStarted.current = true;
    const last = Number(localStorage.getItem(UPDATE_KEY) || 0);
    if (!force && Date.now() - last < SYNC_EVERY) return;
    setSyncing(true);
    onNotice('обновляю базу…');
    try {
      const { map, info } = await fetchStorageMap();
      const known = new Set(BASE.map((t) => t[0]));
      for (const t of extra) known.add(t[0]);
      const fresh = [...map.keys()].filter((id) => !known.has(id) && !id.startsWith('600000'));
      if (!fresh.length) {
        onNotice('');
      } else {
        const added = [];
        for (const id of fresh.slice(0, MAX_NEW_PER_RUN)) {
          const repo = map.get(id);
          const hint = info.get(id) || {};
          let meta = { title: '', artist: '', duration: 0 };
          if (!hint.title) {
            try {
              meta = await readTrackMeta(id, repo);
            } catch (e) {}
          }
          added.push([
            id,
            hint.artist || meta.artist || '',
            hint.title || meta.title || `Трек ${id}`,
            meta.duration || 0,
            repo,
          ]);
        }
        if (added.length) {
          const next = [...extra, ...added];
          setExtra(next);
          saveTracks(next);
          if (onAdded) onAdded(added.map((t) => t[0]));
          onNotice(`В базе ${added.length} ${plural(added.length, 'новый трек', 'новых трека', 'новых треков')}`);
        }
      }
      localStorage.setItem(UPDATE_KEY, String(Date.now()));
    } catch (e) {
      onNotice('база не обновилась — проверь сеть');
    }
    setSyncing(false);
  };

  useEffect(() => {
    syncBase(false);
  }, []);

  return { syncing, syncBase };
}
