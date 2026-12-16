// Последние поисковые запросы: до 10, свежие сверху, хранятся на телефоне.
import { useCallback, useEffect, useState } from 'react';
import { SEARCHES_KEY } from '../constants.js';

const MAX = 10;
const keyOf = (s) => s.toLowerCase().replace(/ё/g, 'е').trim();

const readSearches = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(SEARCHES_KEY));
    if (!Array.isArray(raw)) return [];
    const out = [];
    for (const item of raw) {
      if (typeof item !== 'string') continue;
      const text = item.trim();
      if (!text || out.some((x) => keyOf(x) === keyOf(text))) continue;
      out.push(text);
      if (out.length >= MAX) break;
    }
    return out;
  } catch (e) {
    return [];
  }
};

export function useSearches() {
  const [searches, setSearches] = useState(readSearches);

  useEffect(() => {
    try {
      localStorage.setItem(SEARCHES_KEY, JSON.stringify(searches));
    } catch (e) {}
  }, [searches]);

  const addSearch = useCallback((value) => {
    const text = String(value || '').trim();
    if (!text) return;
    setSearches((prev) => {
      if (prev[0] === text) return prev;
      const k = keyOf(text);
      const rest = prev.filter((x) => keyOf(x) !== k);
      return [text, ...rest].slice(0, MAX);
    });
  }, []);

  const clearSearches = useCallback(() => setSearches([]), []);

  return { searches, addSearch, clearSearches };
}
