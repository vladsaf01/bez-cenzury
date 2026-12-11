import {jsxs as _jsxs, jsx as _jsx} from "react/jsx-runtime";// Строка трека: обложка, название, эквалайзер, сердечко, скачивание, «⋯».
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
      _jsx(Cover, { track: track, size: 40,} )
      , _jsxs('div', { className: "row-main", children: [
        _jsx('div', { className: "row-title", children: track[2]})
        , _jsxs('div', { className: "row-art", children: [
          track[1] || '—'
          , mark && _jsx('span', { className: `mark ${missing ? 'no' : 'ok'}`, children: mark})
          , yandex && !mark && _jsx('span', { className: "ybadge", children: "Я"})
          , track[3] ? ` · ${clock(track[3])}` : ''
        ]})
      ]})
      , !missing && active && (
        _jsxs('span', { className: `eq${playing ? ' on' : ''}`, 'aria-hidden': "true", children: [
          _jsx('i', {} )
          , _jsx('i', {} )
          , _jsx('i', {} )
          , _jsx('i', {} )
        ]})
      )
      , !missing && _jsx(Heart, { on: liked, onClick: onLike,} )
      , !missing && _jsx(CacheButton, { on: cached, busy: cacheBusy, enabled: idbOk, onClick: onCache,} )
      , !missing && _jsx(MoreButton, { onClick: onMenu,} )
    ]})
  );
}
