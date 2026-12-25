// Догрузка новинок из общей базы F_ckCensor — не чаще раза в 6 часов.
import { useEffect, useRef, useState } from 'react';
import { BASE, MAX_NEW_PER_RUN, SYNC_EVERY, UPDATE_KEY } from '../constants.js';
import { isNamed, isNamedTrack, plural } from '../format.js';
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
    // Записи без названия/артиста чиним сразу, не дожидаясь шестичасового окна.
    const needsRepair = extra.some((t) => !isNamedTrack(t));
    if (!force && !needsRepair && Date.now() - last < SYNC_EVERY) return;
    setSyncing(true);
    onNotice('обновляю базу…');
    try {
      const { map, info, readme } = await fetchStorageMap();

      // Чиним старые записи по README сообщества, сохраняя id и позицию.
      let working = extra;
      if (readme.size) {
        const repaired = [];
        let changed = false;
        for (const t of extra) {
          if (isNamedTrack(t)) {
            repaired.push(t);
            continue;
          }
          changed = true;
          const r = readme.get(String(t[0]));
          if (r && isNamed(t[0], r.artist, r.title)) {
            repaired.push([t[0], r.artist, r.title, t[3] || 0, t[4]]);
          }
          // Нечего поставить вместо «Трек <id>» — запись убираем, а не показываем цифры.
        }
        if (changed) {
          working = repaired;
          setExtra(working);
          saveTracks(working);
        }
      }

      const known = new Set(BASE.map((t) => t[0]));
      for (const t of working) known.add(t[0]);
      const fresh = [...map.keys()].filter((id) => !known.has(id) && !id.startsWith('600000'));
      if (!fresh.length) {
        onNotice('');
      } else {
        const added = [];
        for (const id of fresh.slice(0, MAX_NEW_PER_RUN)) {
          const repo = map.get(id);
          const r = readme.get(id) || {};
          const hint = info.get(id) || {};
          let meta = { title: '', artist: '', duration: 0 };
          // Длительность из файла нужна всегда: README сообщества её не содержит.
          try {
            meta = await readTrackMeta(id, repo);
          } catch (e) {}
          const artist = r.artist || hint.artist || meta.artist || '';
          const title = r.title || hint.title || meta.title || '';
          if (!isNamed(id, artist, title)) continue;
          added.push([id, artist, title, meta.duration || 0, repo]);
        }
        if (added.length) {
          const next = [...working, ...added];
          setExtra(next);
          saveTracks(next);
          if (onAdded) onAdded(added.map((t) => t[0]));
          onNotice(`В базе ${added.length} ${plural(added.length, 'новый трек', 'новых трека', 'новых треков')}`);
        } else {
          onNotice('');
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
