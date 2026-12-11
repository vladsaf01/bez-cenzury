// Лайки: сердечко с любого экрана попадает в «Мне нравится».
import { useEffect, useMemo, useState } from 'react';
import { LIKE_KEY } from '../constants.js';
import { readList } from '../storage.js';

export function useLikes(yandexIds) {
  const [likes, setLikes] = useState(() => readList(LIKE_KEY));

  const liked = useMemo(() => new Set(likes), [likes]);

  useEffect(() => {
    try {
      localStorage.setItem(LIKE_KEY, JSON.stringify(likes));
    } catch (e) {}
  }, [likes]);

  // Импорт из Яндекса — это папка, а не лайки: снимаем те сердечки, что ставились автоматом.
  useEffect(() => {
    const key = 'bez-cenzury.import-unliked.v1';
    let done = false;
    try {
      done = !!localStorage.getItem(key);
    } catch (e) {}
    if (done) return;
    setLikes((prev) => prev.filter((id) => !yandexIds.has(id)));
    try {
      localStorage.setItem(key, '1');
    } catch (e) {}
  }, [yandexIds]);

  const toggleLike = (id) => {
    setLikes((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [id, ...prev]));
  };

  return { likes, liked, toggleLike };
}
