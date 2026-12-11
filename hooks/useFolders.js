// Свои папки: отдельные списки треков, лайки от них не зависят.
import { useEffect, useState } from 'react';
import { FOLDERS_KEY } from '../constants.js';
import { readFolders } from '../storage.js';

const newId = () => `f${Date.now().toString(36)}`;

export function useFolders(onNotice) {
  const [folders, setFolders] = useState(readFolders);

  useEffect(() => {
    try {
      localStorage.setItem(FOLDERS_KEY, JSON.stringify(folders));
    } catch (e) {}
  }, [folders]);

  const newFolder = (trackId) => {
    const name = (prompt('Название папки', 'Новая папка') || '').trim();
    if (!name) return;
    setFolders((prev) => [...prev, { id: newId(), name, ids: trackId ? [trackId] : [] }]);
    onNotice(`Папка «${name}» создана`);
  };

  const renameFolder = (fid, name) => {
    const clean = (name || '').trim();
    if (!clean) return;
    setFolders((prev) => prev.map((f) => (f.id === fid ? { ...f, name: clean } : f)));
    onNotice(`Папка переименована в «${clean}»`);
  };

  // Удаляется только папка: треки остаются в базе, лайках и других папках.
  const deleteFolder = (fid) => {
    const gone = folders.find((f) => f.id === fid);
    setFolders((prev) => prev.filter((f) => f.id !== fid));
    if (gone) onNotice(`Папка «${gone.name}» удалена`);
  };

  const addToFolder = (fid, trackId) => {
    setFolders((prev) =>
      prev.map((f) =>
        f.id === fid && !f.ids.includes(trackId) ? { ...f, ids: [trackId, ...f.ids] } : f,
      ),
    );
  };

  const removeFromFolder = (fid, trackId) => {
    setFolders((prev) =>
      prev.map((f) => (f.id === fid ? { ...f, ids: f.ids.filter((x) => x !== trackId) } : f)),
    );
  };

  return { folders, newFolder, renameFolder, deleteFolder, addToFolder, removeFromFolder };
}
