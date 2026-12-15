// Закреплённые исполнители: свой список, свой порядок, хранится на телефоне.
import { useEffect, useMemo, useState } from 'react';
import { PINNED, PINS_KEY } from '../constants.js';

const readPins = () => {
  try {
    const raw = JSON.parse(localStorage.getItem(PINS_KEY) || 'null');
    if (Array.isArray(raw)) return raw.filter((x) => typeof x === 'string' && x);
  } catch (e) {}
  return [...PINNED];
};

export function usePins(notice) {
  const [pins, setPins] = useState(readPins);
  useEffect(() => {
    try {
      localStorage.setItem(PINS_KEY, JSON.stringify(pins));
    } catch (e) {}
  }, [pins]);

  const pinned = useMemo(() => new Set(pins), [pins]);

  const pin = (name) => {
    setPins((prev) => (prev.includes(name) ? prev : [...prev, name]));
    if (notice) notice(`«${name}» закреплён`);
  };

  const unpin = (name) => {
    setPins((prev) => prev.filter((x) => x !== name));
    if (notice) notice(`«${name}» откреплён`);
  };

  // Сдвиг внутри закреплённых: -1 вверх, +1 вниз. Края не двигаются.
  const move = (name, delta) => {
    setPins((prev) => {
      const i = prev.indexOf(name);
      const j = i + delta;
      if (i < 0 || j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      next[i] = prev[j];
      next[j] = name;
      return next;
    });
  };

  return { pins, pinned, pin, unpin, move };
}
