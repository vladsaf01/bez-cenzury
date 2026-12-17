import {jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment} from "react/jsx-runtime";// Выдача поиска по разделам: треки, исполнители, папки. Пустые разделы скрыты.
import { useEffect, useState } from 'react';
import { letter } from '../format.js';
import { tileFor } from '../cover.js';
import TrackList from './TrackList.js';

const PAGE = 60;

export default function SearchResults({
  search,
  query,
  now,
  playing,
  liked,
  cached,
  busyCache,
  idbOk,
  yandexIds,
  onTapTrack,
  onDown,
  onUp,
  onContext,
  onLike,
  onLikeLongPress,
  onCache,
  onMenu,
  onPickArtist,
  onOpenFolder,
}) {
  const [limit, setLimit] = useState(PAGE);
  useEffect(() => {
    setLimit(PAGE);
  }, [query]);

  if (!search) return null;
  if (search.short) return _jsx('p', { className: "hint", children: "Введи хотя бы 2 символа."    });

  const tracks = search.tracks.slice(0, limit);
  const none = !search.tracks.length && !search.artists.length && !search.folders.length;

  return (
    _jsxs(_Fragment, { children: [
      search.tracks.length > 0 && (
        _jsxs('section', { children: [
          _jsx('div', { className: "group", children: "Треки"})
          , _jsx(TrackList, {
            items: tracks,
            now: now,
            playing: playing,
            liked: liked,
            cached: cached,
            busyCache: busyCache,
            idbOk: idbOk,
            yandexIds: yandexIds,
            yandexMarks: false,
            onTap: onTapTrack,
            onDown: onDown,
            onUp: onUp,
            onContext: onContext,
            onLike: onLike,
            onLikeLongPress: onLikeLongPress,
            onCache: onCache,
            onMenu: onMenu,
            empty: "",}
          )
          , search.tracks.length > limit && (
            _jsx('button', { className: "loadmore", onClick: () => setLimit((n) => n + PAGE), children: "Показать ещё"

            })
          )
        ]})
      )

      , search.artists.length > 0 && (
        _jsxs('section', { children: [
          _jsx('div', { className: "group", children: "Исполнители"})
          , search.artists.map(([name, count]) => (
            _jsxs('button', { className: "arow", onClick: () => onPickArtist(name), children: [
              _jsx('span', { className: "atile", style: { background: tileFor(name) }, children: 
                letter(name)
              })
              , _jsx('span', { className: "aname", children: name})
              , _jsx('span', { className: "acount", children: count})
            ]}, name)
          ))
        ]})
      )

      , search.folders.length > 0 && (
        _jsxs('section', { children: [
          _jsx('div', { className: "group", children: "Папки"})
          , search.folders.map((f) => (
            _jsxs('button', { className: "arow", onClick: () => onOpenFolder(f), children: [
              _jsx('span', { className: "atile", style: { background: f.color }, children: 
                f.icon
              })
              , _jsx('span', { className: "aname", children: f.name})
              , _jsx('span', { className: "acount", children: f.count})
            ]}, f.id)
          ))
        ]})
      )

      , none && _jsx('p', { className: "hint", children: "Ничего не нашлось."  })
    ]})
  );
}
