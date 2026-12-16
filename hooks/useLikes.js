// Лайки и дизлайки: сердечко с любого экрана попадает в «Мне нравится»,
// дизлайк — в «Мне не нравится». Одно исключает другое.
import { useEffect, useMemo, useState } from 'react';
import { DISLIKE_KEY, LIKE_KEY } from '../constants.js';
import { readList } from '../storage.js';

export function useLikes(yandexIds) {
  const [likes, setLikes] = useState(() => readList(LIKE_KEY));
  const [dislikes, setDislikes] = useState(() => readList(DISLIKE_KEY));

  const liked = useMemo(() => new Set(likes), [likes]);
  const disliked = useMemo(() => new Set(dislikes), [dislikes]);

  useEffect(() => {
    try {
      localStorage.setItem(LIKE_KEY, JSON.stringify(likes));
    } catch (e) {}
  }, [likes]);

  useEffect(() => {
    try {
      localStorage.setItem(DISLIKE_KEY, JSON.stringify(dislikes));
    } catch (e) {}
  }, [dislikes]);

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
    const wasLiked = liked.has(id);
    setLikes((prev) => (wasLiked ? prev.filter((x) => x !== id) : [id, ...prev.filter((x) => x !== id)]));
    if (!wasLiked) setDislikes((prev) => prev.filter((x) => x !== id));
  };

  const toggleDislike = (id) => {
    const wasDisliked = disliked.has(id);
    setDislikes((prev) =>
      wasDisliked ? prev.filter((x) => x !== id) : [id, ...prev.filter((x) => x !== id)],
    );
    if (!wasDisliked) setLikes((prev) => prev.filter((x) => x !== id));
  };

  const removeDislike = (id) => setDislikes((prev) => prev.filter((x) => x !== id));

  return { likes, liked, dislikes, disliked, toggleLike, toggleDislike, removeDislike };
}
