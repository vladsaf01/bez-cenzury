// Долгое нажатие на строку открывает меню трека; короткий тап играет.
import { useEffect, useRef } from 'react';
import { PRESS_MS } from '../constants.js';

export function useLongPress(onLongPress, ms = PRESS_MS) {
  const state = useRef({ timer: null, fired: false });

  useEffect(
    () => () => {
      clearTimeout(state.current.timer);
    },
    [],
  );

  const onDown = (arg) => {
    state.current.fired = false;
    clearTimeout(state.current.timer);
    state.current.timer = setTimeout(() => {
      state.current.fired = true;
      onLongPress(arg);
    }, ms);
  };

  const onUp = () => clearTimeout(state.current.timer);

  // Тап, которым закончилось долгое нажатие, не должен ещё и включать трек.
  const wasLong = () => {
    if (!state.current.fired) return false;
    state.current.fired = false;
    return true;
  };

  return { onDown, onUp, wasLong };
}
