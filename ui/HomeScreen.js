import {jsxs as _jsxs, jsx as _jsx} from "react/jsx-runtime";// Экран «Коллекция»: большая «Моя волна» и строки-плитки как в Яндекс Музыке.
import { artists, plural, tracks } from '../format.js';
import Tile from './Tile.js';

export default function HomeScreen({
  likedCount,
  dislikedCount,
  historyCount,
  yandexCount,
  localCount,
  cachedCount,
  cacheMB,
  artistCount,
  trackCount,
  idbOk,
  folders,
  notice,
  syncing,
  newsCount,
  onShuffle,
  onShuffleLiked,
  onOpen,
  onOpenFolder,
  onNewFolder,
  onDismissNotice,
}) {
  return (
    _jsxs('div', { className: "screen", children: [
      _jsxs('div', { className: "hero", children: [
        _jsx('div', { className: "eyebrow", children: "Коллекция"})
        , _jsx('h1', { children: "Без цензуры" })
      ]})

      , _jsxs('button', { className: "wave", onClick: onShuffle, children: [
        _jsx('span', { className: "wave-glow",} )
        , _jsx('span', { className: "wave-play", children: 
          _jsx('svg', { viewBox: "0 0 24 24"   , width: "30", height: "30", 'aria-hidden': "true", children: 
            _jsx('path', { d: "M8 5v14l11-7z" , fill: "currentColor",} )
          })
        })
        , _jsx('span', { className: "wave-title", children: "Моя волна" })
        , _jsxs('span', { className: "wave-sub", children: ["из всех треков · "    , tracks(trackCount)]})
      ]})

      , _jsxs('button', { className: "wave wave-alt" , onClick: onShuffleLiked, children: [
        _jsx('span', { className: "wave-glow",} )
        , _jsx('span', { className: "wave-play", children: 
          _jsx('svg', { viewBox: "0 0 24 24"   , width: "24", height: "24", 'aria-hidden': "true", children: 
            _jsx('path', { d: "M8 5v14l11-7z" , fill: "currentColor",} )
          })
        })
        , _jsx('span', { className: "wave-title", children: "Моя волна по «Мне нравится»"    })
        , _jsx('span', { className: "wave-sub", children: 
          likedCount
            ? `из «Мне нравится» · ${tracks(likedCount)}`
            : 'сначала добавь треки в «Мне нравится»'
        })
      ]})

      , newsCount > 0 && (
        _jsxs('button', { className: "news", onClick: () => onOpen('news'), children: [
          _jsx('span', { className: "news-dot",} )
          , _jsxs('span', { className: "news-txt", children: [
            newsCount, " " , plural(newsCount, 'новый трек', 'новых трека', 'новых треков'), " в базе"
          ]})
          , _jsx('span', { className: "chev", children: "›"})
        ]})
      )

      , _jsxs('div', { className: "tiles", children: [
        _jsx(Tile, { icon: "♥", color: "#ff3b5c", title: "Мне нравится" , sub: tracks(likedCount), onClick: () => onOpen('liked'),} )
        , _jsx(Tile, { icon: "👎", color: "#8e8e93", title: "Мне не нравится"  , sub: tracks(dislikedCount), onClick: () => onOpen('disliked'),} )
        , _jsx(Tile, { icon: "🕘", color: "#ff9500", title: "Недавно слушал" , sub: tracks(historyCount), onClick: () => onOpen('history'),} )
        , _jsx(Tile, { icon: "Я", color: "#ffcc00", title: "Яндекс Музыка" , sub: tracks(yandexCount), onClick: () => onOpen('yandex'),} )
        , _jsx(Tile, {
          icon: "↓",
          color: "#1db954",
          title: "Скачано",
          sub: idbOk ? `${tracks(cachedCount)}${cacheMB ? ` · ${cacheMB} МБ` : ''}` : 'недоступно',
          onClick: () => onOpen('cached'),}
        )
        , _jsx(Tile, { icon: "🌐", color: "#5856d6", title: "Заказать трек" , sub: localCount ? tracks(localCount) : 'заказ из сети', onClick: () => onOpen('downloaded'),} )
        , _jsx(Tile, { icon: "🎤", color: "#7c3aed", title: "Исполнители", sub: artists(artistCount), onClick: () => onOpen('artists'),} )
        , _jsx(Tile, { icon: "♪", color: "#3b82f6", title: "Все треки" , sub: tracks(trackCount), onClick: () => onOpen('all'),} )
        , folders.map((f) => (
          _jsx(Tile, { icon: "▤", color: "#0a84ff", title: f.name, sub: tracks(f.ids.length), onClick: () => onOpenFolder(f.id),}, f.id )
        ))
        , _jsxs('button', { className: "newfolder", onClick: onNewFolder, children: [
          _jsx('span', { className: "nf-ic", children: "＋"}), " Новая папка"
        ]})
      ]})

      , notice && (
        _jsxs('p', { className: "notice", onClick: () => (syncing ? null : onDismissNotice()), children: [
          syncing ? '⏳ ' : ''
          , notice
        ]})
      )
    ]})
  );
}
