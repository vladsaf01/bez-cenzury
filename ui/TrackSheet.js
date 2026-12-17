import {jsx as _jsx, jsxs as _jsxs} from "react/jsx-runtime";// Нижнее меню трека: очередь, артист, плейлисты, лайк. Фон замыливается в CSS.
import { useRef, useState } from 'react';
import Cover from '../cover.js';
import { parts } from '../format.js';
import Icon from './Icon.js';

export default function TrackSheet({
  track,
  view,
  liked,
  disliked,
  folders,
  screen,
  folderName,
  onView,
  onClose,
  onPlayNext,
  onToQueue,
  onTrackWave,
  onGoArtist,
  onPickArtist,
  onToggleLike,
  onToggleDislike,
  onShareLink,
  onShareFile,
  onAddToLiked,
  onAddToFolder,
  onNewFolder,
  onRemoveFromFolder,
}) {
  const names = parts(track[1]);
  const [dy, setDy] = useState(0);
  const [dragging, setDragging] = useState(false);
  const startY = useRef(0);

  const down = (e) => {
    startY.current = e.clientY;
    setDragging(true);
  };

  const move = (e) => {
    if (!dragging) return;
    const d = Math.max(0, e.clientY - startY.current);
    setDy(d < 120 ? d : 120 + (d - 120) * 0.3);
  };

  const up = () => {
    if (!dragging) return;
    setDragging(false);
    if (dy > 90) {
      setDy(600);
      setTimeout(onClose, 180);
    } else {
      setDy(0);
    }
  };

  return (
    _jsx('div', { className: "sheet-wrap", onClick: onClose, children: 
      _jsxs('div', {
        className: "sheet",
        style: {
          transform: `translateY(${dy}px)`,
          transition: dragging ? 'none' : 'transform 0.28s cubic-bezier(0.2, 0.9, 0.2, 1)',
        },
        onClick: (e) => e.stopPropagation(),
 children: [
        _jsx('div', {
          className: "sheet-grab",
          onPointerDown: down,
          onPointerMove: move,
          onPointerUp: up,
          onPointerCancel: up,
 children: 
          _jsx('span', {} )
        })
        , _jsxs('div', { className: "sheet-head", children: [
          _jsx(Cover, { track: track, size: 48,} )
          , _jsxs('div', { className: "sheet-txt", children: [
            _jsx('div', { className: "sheet-title", children: track[2]})
            , _jsx('div', { className: "sheet-art", children: track[1] || '—'})
          ]})
          , _jsx('button', { className: "sheet-x", 'aria-label': "Закрыть", onClick: onClose, children: 
            _jsx(Icon, { name: "close", size: 16,} )
          })
        ]})

        , view === 'main' && (
          _jsxs('div', { className: "menu", children: [
            _jsxs('button', { className: "mi", onClick: () => onPlayNext(track), children: [
              _jsx('span', { className: "mi-t", children: "Играть следующим" })
              , _jsx(Icon, { name: "skip", size: 19,} )
            ]})
            , _jsxs('button', { className: "mi", onClick: () => onToQueue(track), children: [
              _jsx('span', { className: "mi-t", children: "Добавить в очередь"  })
              , _jsx(Icon, { name: "queue", size: 19,} )
            ]})
            , _jsxs('button', { className: "mi", onClick: () => onTrackWave(track), children: [
              _jsx('span', { className: "mi-t", children: "Моя волна по треку"   })
              , _jsx(Icon, { name: "wave", size: 19,} )
            ]})
            , _jsxs('button', { className: "mi", onClick: () => onGoArtist(track), children: [
              _jsxs('span', { className: "mi-t", children: ["Перейти к артисту"  , names.length > 1 ? '…' : '']})
              , _jsx(Icon, { name: "mic", size: 19,} )
            ]})
            , _jsxs('button', { className: "mi", onClick: () => onView('folders'), children: [
              _jsx('span', { className: "mi-t", children: "Добавить в плейлист"  })
              , _jsx(Icon, { name: "list", size: 19,} )
            ]})
            , _jsxs('button', { className: "mi", onClick: () => onShareLink(track), children: [
              _jsx('span', { className: "mi-t", children: "Поделиться ссылкой" })
              , _jsx(Icon, { name: "share", size: 19,} )
            ]})
            , _jsxs('button', { className: "mi", onClick: () => onShareFile(track), children: [
              _jsx('span', { className: "mi-t", children: "Поделиться файлом" })
              , _jsx(Icon, { name: "file", size: 19,} )
            ]})
            , _jsxs('button', { className: "mi", onClick: () => onToggleLike(track), children: [
              _jsx('span', { className: "mi-t", children: liked ? 'Убрать из «Мне нравится»' : 'Нравится'})
              , _jsx(Icon, { name: "heart", size: 19,} )
            ]})
            , _jsxs('button', {
              className: `mi${screen === 'disliked' && disliked ? ' danger' : ''}`,
              onClick: () => onToggleDislike(track),
 children: [
              _jsx('span', { className: "mi-t", children: disliked ? 'Убрать из «Мне не нравится»' : 'Мне не нравится'})
              , _jsx(Icon, { name: "dislike", size: 19,} )
            ]})
            , screen === 'folder' && (
              _jsxs('button', { className: "mi danger" , onClick: () => onRemoveFromFolder(track), children: [
                _jsxs('span', { className: "mi-t", children: ["Убрать из «"  , folderName, "»"]})
                , _jsx(Icon, { name: "close", size: 19,} )
              ]})
            )
          ]})
        )

        , view === 'artists' && (
          _jsxs('div', { className: "menu", children: [
            _jsx('div', { className: "menu-h", children: "Кто из артистов?"  })
            , names.map((name) => (
              _jsxs('button', { className: "mi", onClick: () => onPickArtist(name), children: [
                _jsx('span', { className: "mi-t", children: name})
                , _jsx('span', { className: "chev", children: "›"})
              ]}, name)
            ))
            , _jsx('button', { className: "mi", onClick: () => onView('main'), children: 
              _jsx('span', { className: "mi-t muted" , children: "Назад"})
            })
          ]})
        )

        , view === 'folders' && (
          _jsxs('div', { className: "menu", children: [
            _jsx('div', { className: "menu-h", children: "Куда добавить" })
            , _jsxs('button', { className: "mi", onClick: () => onAddToLiked(track), children: [
              _jsxs('span', { className: "mi-t", children: [
                _jsx('span', { className: "mi-emoji", children: "💜"}), "Мне нравится"
              ]})
              , _jsx(Icon, { name: "heart", size: 19,} )
            ]})
            , folders.map((f) => (
              _jsxs('button', { className: "mi", onClick: () => onAddToFolder(f.id, track), children: [
                _jsxs('span', { className: "mi-t", children: [
                  _jsx('span', { className: "mi-emoji", children: f.emoji || '📁'})
                  , f.name
                ]})
                , _jsx('span', { className: "mi-n", children: f.ids.includes(track[0]) ? '✓' : f.ids.length})
              ]}, f.id)
            ))
            , _jsxs('button', { className: "mi add" , onClick: () => onNewFolder(track), children: [
              _jsx('span', { className: "mi-t", children: "Новая папка" })
              , _jsx(Icon, { name: "plus", size: 19,} )
            ]})
            , _jsx('button', { className: "mi", onClick: () => onView('main'), children: 
              _jsx('span', { className: "mi-t muted" , children: "Назад"})
            })
          ]})
        )
      ]})
    })
  );
}
