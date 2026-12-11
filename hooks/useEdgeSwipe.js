// Свайп от левого края возвращает назад.
import { useRef } from 'react';

export function useEdgeSwipe(onBack, { edge = 26, distance = 70 } = {}) {
  const state = useRef({ active: false, x: 0 });

  return {
    onPointerDown: (e) => {
      if (e.clientX < edge) state.current = { active: true, x: e.clientX };
    },
    onPointerMove: (e) => {
      if (state.current.active && e.clientX - state.current.x > distance) {
        state.current.active = false;
        onBack();
      }
    },
    onPointerUp: () => {
      state.current.active = false;
    },
    onPointerCancel: () => {
      state.current.active = false;
    },
  };
}
