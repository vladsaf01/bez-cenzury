// Подгрузка списка по 120 при прокрутке до конца, плюс кнопка «Показать ещё».
import { useCallback, useEffect, useRef, useState } from 'react';
import { LIMIT } from '../constants.js';

export function usePagination(visible, listKey) {
  // Сколько показано — помним для каждого списка: возврат из артиста не сбрасывает позицию.
  const [more, setMore] = useState({});
  const limit = more[listKey] || LIMIT;
  const shown = visible.slice(0, limit);
  const bottomRef = useRef(null);

  const loadMore = useCallback(() => {
    setMore((prev) => ({ ...prev, [listKey]: (prev[listKey] || LIMIT) + LIMIT }));
  }, [listKey]);

  useEffect(() => {
    const el = bottomRef.current;
    if (!el) return;
    const io = new IntersectionObserver(
      (entries) => {
        if (entries.some((e) => e.isIntersecting)) loadMore();
      },
      { rootMargin: '600px 0px' },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [listKey, limit, visible.length, loadMore]);

  return { shown, limit, loadMore, bottomRef, hasMore: limit < visible.length };
}
