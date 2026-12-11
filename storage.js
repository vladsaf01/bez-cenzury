// Чтение и запись того, что приложение держит в localStorage.
import { EXTRA_KEY, FOLDERS_KEY } from './constants.js';

export function readList(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key));
    if (Array.isArray(saved)) return saved.filter((x) => typeof x === 'string');
  } catch (e) {}
  return [];
}

export function readFolders() {
  try {
    const saved = JSON.parse(localStorage.getItem(FOLDERS_KEY));
    if (!Array.isArray(saved)) return [];
    return saved
      .filter((f) => f && typeof f.id === 'string' && typeof f.name === 'string' && Array.isArray(f.ids))
      .map((f) => ({ id: f.id, name: f.name, ids: f.ids.filter((x) => typeof x === 'string') }));
  } catch (e) {
    return [];
  }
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
