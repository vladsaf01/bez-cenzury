import {jsxs as _jsxs, jsx as _jsx} from "react/jsx-runtime";// Строка трека: обложка, название, исполнитель, длительность, эквалайзер, лайк, скачивание, «⋯».
import Cover from '../cover.js';
import { clock } from '../format.js';
import { CacheButton, Heart, MoreButton } from './Buttons.js';

export default function TrackRow({
  track,
  active,
  playing,
  yandex,
  liked,
  cached,
  cacheBusy,
  idbOk,
  mark,
  missing,
  onTap,
  onDown,
  onUp,
  onContext,
  onLike,
  onLikeLongPress,
  onCache,
  onMenu,
}) {
  return (
    _jsxs('div', {
      className: `row${active ? ' on' : ''}${missing ? ' missing' : ''}`,
      onClick: onTap,
      onPointerDown: missing ? undefined : onDown,
      onPointerUp: missing ? undefined : onUp,
      onPointerLeave: missing ? undefined : onUp,
      onPointerCancel: missing ? undefined : onUp,
      onContextMenu: 
        missing
          ? undefined
          : (e) => {
              e.preventDefault();
              onContext();
            }
      ,
      role: missing ? undefined : 'button',
      tabIndex: missing ? undefined : 0,
 children: [
      _jsx(Cover, { track: track, size: 38,} )
      , _jsxs('div', { className: "row-main", children: [
        _jsx('div', { className: "row-title", children: track[2]})
        , _jsx('div', { className: "row-art", children: 
          _jsxs('span', { children: [
            track[1] || '—'
            , mark && _jsx('span', { className: `mark ${missing ? 'no' : 'ok'}`, children: mark})
            , yandex && !mark && _jsx('span', { className: "ybadge", children: "Я"})
          ]})
        })
      ]})
      , !missing && active && (
        _jsxs('span', { className: `eq${playing ? ' on' : ''}`, 'aria-hidden': "true", children: [
          _jsx('i', {} )
          , _jsx('i', {} )
          , _jsx('i', {} )
          , _jsx('i', {} )
        ]})
      )
      , track[3] ? _jsx('span', { className: "row-dur", children: clock(track[3])}) : null
      , !missing && (
        _jsx(Heart, {
          on: liked,
          onClick: onLike,
          onLongPress: onLikeLongPress ? () => onLikeLongPress(track) : undefined,}
        )
      )
      , !missing && _jsx(CacheButton, { on: cached, busy: cacheBusy, enabled: idbOk, onClick: onCache,} )
      , !missing && _jsx(MoreButton, { onClick: onMenu,} )
    ]})
  );
}
