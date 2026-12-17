// Папки: стандартные (🔥 Огонь, 🚗 В дорогу, 💪 Тренировка) и свои.
// «Мне нравится» остаётся обычным лайком и живёт в likes.v1.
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

  const newFolder = (name, emoji, trackId) => {
    const clean = (name || '').trim();
    if (!clean) return false;
    const pic = (emoji || '').trim() || '📁';
    const id = newId();
    setFolders((prev) => [
      ...prev,
      { id, name: clean, emoji: pic, builtin: false, ids: trackId ? [trackId] : [] },
    ]);
    onNotice(`Папка «${pic} ${clean}» создана`);
    return true;
  };

  const renameFolder = (fid, name, emoji) => {
    const clean = (name || '').trim();
    const target = folders.find((f) => f.id === fid);
    if (!clean || !target || target.builtin) return false;
    const pic = (emoji || '').trim() || target.emoji || '📁';
    setFolders((prev) =>
      prev.map((f) => (f.id === fid && !f.builtin ? { ...f, name: clean, emoji: pic } : f)),
    );
    onNotice(`Папка переименована в «${pic} ${clean}»`);
    return true;
  };

  // Удаляется только папка: лайки, треки и другие папки не трогаем.
  const deleteFolder = (fid) => {
    const gone = folders.find((f) => f.id === fid);
    if (!gone || gone.builtin) return false;
    setFolders((prev) => prev.filter((f) => f.id !== fid));
    onNotice(`Папка «${gone.emoji || '📁'} ${gone.name}» удалена`);
    return true;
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

  return {
    folders,
    newFolder,
    renameFolder,
    deleteFolder,
    addToFolder,
    removeFromFolder,
  };
}
