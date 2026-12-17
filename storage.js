// Чтение и запись того, что приложение держит в localStorage.
import { DEFAULT_FOLDERS, EXTRA_KEY, FOLDERS_KEY, FOLDERS_V1_KEY } from './constants.js';

export function readList(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved)) return saved.filter((x) => typeof x === 'string');
  } catch (e) {}
  return [];
}

const cleanEmoji = (e) => (typeof e === 'string' && e.trim() ? e.trim().slice(0, 8) : '📁');

// v2 хранит папки с эмодзи и стандартные папки; старый v1 мигрируем без потери треков.
export function readFolders() {
  const parse = (key) => {
    try {
      const raw = JSON.parse(localStorage.getItem(key));
      return Array.isArray(raw) ? raw : null;
    } catch (e) {
      return null;
    }
  };
  let saved = parse(FOLDERS_KEY);
  if (!saved) saved = parse(FOLDERS_V1_KEY);
  const list = (saved || [])
    .filter((f) => f && typeof f.id === 'string' && typeof f.name === 'string' && Array.isArray(f.ids))
    .map((f) => ({
      id: f.id,
      name: f.name,
      emoji: cleanEmoji(f.emoji),
      builtin: !!f.builtin,
      ids: f.ids.filter((x) => typeof x === 'string'),
    }));
  const seen = new Set(list.map((f) => f.id));
  const defaults = DEFAULT_FOLDERS.filter((f) => !seen.has(f.id)).map((f) => ({
    ...f,
    ids: [],
  }));
  return [...defaults, ...list];
}

export function readTracks(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (!Array.isArray(saved)) return [];
    return saved.filter((t) => Array.isArray(t) && t.length === 5 && typeof t[0] === 'string');
  } catch (e) {
    return [];
  }
}

export function saveTracks(list) {
  try {
    localStorage.setItem(EXTRA_KEY, JSON.stringify(list));
  } catch (e) {}
}
