import {jsxs as _jsxs, Fragment as _Fragment, jsx as _jsx} from "react/jsx-runtime";// Список треков: строки, пустая подсказка и подгрузка внизу.
import { isLocal } from '../format.js';
import TrackRow from './TrackRow.js';

export default function TrackList({
  items,
  now,
  playing,
  liked,
  cached,
  busyCache,
  idbOk,
  yandexIds,
  yandexMarks,
  onTap,
  onDown,
  onUp,
  onContext,
  onLike,
  onLikeLongPress,
  onCache,
  onMenu,
  empty,
  footer,
}) {
  const current = now ? now[0] : null;

  return (
    _jsxs(_Fragment, { children: [
      items.map((t) => (
        _jsx(TrackRow, {

          track: t,
          active: current === t[0],
          playing: playing && current === t[0],
          yandex: yandexIds.has(t[0]),
          liked: liked.has(t[0]),
          cached: cached.has(t[0]) || isLocal(t),
          cacheBusy: busyCache.has(t[0]),
          idbOk: idbOk,
          mark: yandexMarks ? (t[4] === -1 ? 'нет' : 'есть') : null,
          missing: yandexMarks && t[4] === -1,
          onTap: () => onTap(t),
          onDown: () => onDown(t),
          onUp: onUp,
          onContext: () => onContext(t),
          onLike: () => onLike(t),
          onLikeLongPress: onLikeLongPress,
          onCache: () => onCache(t),
          onMenu: () => onMenu(t),}, t[0]
        )
      ))

      , items.length === 0 && empty && _jsx('p', { className: "hint", children: empty})
      , footer
    ]})
  );
}
