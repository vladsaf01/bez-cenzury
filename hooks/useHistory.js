// История прослушиваний: уникальные треки, свежие сверху, счётчик запусков.
import { useEffect, useState } from 'react';
import { HISTORY_KEY } from '../constants.js';

const HISTORY_MAX = 200;

const readHistory = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(HISTORY_KEY));
    if (!Array.isArray(raw)) return [];
    const out = [];
    for (const item of raw) {
      if (!item || typeof item.id !== 'string') continue;
      if (out.some((x) => x.id === item.id)) continue;
      const at = Number(item.at) || 0;
      const count = Math.max(1, Math.floor(Number(item.count) || 1));
      out.push({ id: item.id, at, count });
      if (out.length >= HISTORY_MAX) break;
    }
    return out;
  } catch (e) {
    return [];
  }
};

export function useHistory() {
  const [history, setHistory] = useState(readHistory);

  useEffect(() => {
    try {
      localStorage.setItem(HISTORY_KEY, JSON.stringify(history));
    } catch (e) {}
  }, [history]);

  const recordPlay = (id) => {
    if (!id) return;
    const at = Date.now();
    setHistory((prev) => {
      const old = prev.find((x) => x.id === id);
      const entry = { id, at, count: (old ? old.count : 0) + 1 };
      return [entry, ...prev.filter((x) => x.id !== id)].slice(0, HISTORY_MAX);
    });
  };

  return { history, recordPlay };
}
