import {jsx as _jsx, jsxs as _jsxs} from "react/jsx-runtime";// Главная: приветствие, «Моя волна» со стопкой обложек, категории, недавние треки и коллекция с превью.
import { artists, plural, tracks } from '../format.js';
import Cover from '../cover.js';
import Chips from './Chips.js';
import Icon from './Icon.js';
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
  recentTracks = [],
  waveCovers = [],
  likedCovers = [],
  coverSets = {},
  onPlayTrack,
  onShuffle,
  onShuffleLiked,
  onOpen,
  onOpenFolder,
  onNewFolder,
  onDismissNotice,
}) {
  const chips = [
    { key: 'liked', label: 'Мне нравится', onClick: () => onOpen('liked') },
    { key: 'history', label: 'Недавно слушал', onClick: () => onOpen('history') },
    { key: 'yandex', label: 'Яндекс Музыка', onClick: () => onOpen('yandex') },
    { key: 'cached', label: 'Скачано', onClick: () => onOpen('cached') },
    { key: 'artists', label: 'Исполнители', onClick: () => onOpen('artists') },
    { key: 'downloaded', label: 'Заказать трек', onClick: () => onOpen('downloaded') },
  ];

  const stack = (list, max) =>
    list.slice(0, max).map((t, i) => (
      _jsx('span', { className: `stack-item st${i}`, children: 
        _jsx(Cover, { track: t, size: max === 2 ? 46 : 58,} )
      }, t[0])
    ));

  return (
    _jsxs('div', { className: "screen home" , children: [
      _jsxs('header', { className: "topbar", children: [
        _jsx('button', { className: "avatar", onClick: () => onOpen('account'), 'aria-label': "Профиль и регистрация"  , children: "В"

        })
        , _jsxs('div', { className: "topbar-txt", children: [
          _jsx('div', { className: "eyebrow", children: "Без цензуры" })
          , _jsx('h1', { children: "Привет, Влад" })
        ]})
        , _jsx('button', { className: "roundbtn", onClick: () => onOpen('all'), 'aria-label': "Поиск по библиотеке"  , children: 
          _jsx(Icon, { name: "search", size: 20,} )
        })
      ]})

      , _jsxs('button', { className: "wave", onClick: onShuffle, children: [
        _jsx('span', { className: "wave-glow",} )
        , _jsxs('span', { className: "wave-copy", children: [
          _jsx('span', { className: "wave-eyebrow", children: "Случайный порядок" })
          , _jsx('span', { className: "wave-title", children: "Моя волна" })
          , _jsxs('span', { className: "wave-sub", children: ["из всех треков · "    , tracks(trackCount)]})
        ]})
        , _jsxs('span', { className: "wave-side", children: [
          _jsx('span', { className: "cover-stack", children: stack(waveCovers, 3)})
          , _jsx('span', { className: "wave-play", children: 
            _jsx('svg', { viewBox: "0 0 24 24"   , width: "20", height: "20", 'aria-hidden': "true", children: 
              _jsx('path', { d: "M8 5v14l11-7z" , fill: "currentColor",} )
            })
          })
        ]})
      ]})

      , _jsxs('button', { className: "wave wave-alt" , onClick: onShuffleLiked, children: [
        _jsx('span', { className: "wave-glow",} )
        , _jsxs('span', { className: "wave-copy", children: [
          _jsx('span', { className: "wave-title", children: "Моя волна по «Мне нравится»"    })
          , _jsx('span', { className: "wave-sub", children: 
            likedCount ? `из «Мне нравится» · ${tracks(likedCount)}` : 'сначала добавь треки в «Мне нравится»'
          })
        ]})
        , _jsxs('span', { className: "wave-side", children: [
          likedCovers.length > 0 ? (
            _jsx('span', { className: "cover-stack", children: stack(likedCovers, 2)})
          ) : (
            _jsx('span', { className: "wave-empty", children: 
              _jsx(Icon, { name: "heart", size: 20,} )
            })
          )
          , _jsx('span', { className: "wave-play", children: 
            _jsx('svg', { viewBox: "0 0 24 24"   , width: "16", height: "16", 'aria-hidden': "true", children: 
              _jsx('path', { d: "M8 5v14l11-7z" , fill: "currentColor",} )
            })
          })
        ]})
      ]})

      , _jsx(Chips, { items: chips,} )

      , newsCount > 0 && (
        _jsxs('button', { className: "news", onClick: () => onOpen('news'), children: [
          _jsx('span', { className: "news-dot",} )
          , _jsxs('span', { className: "news-txt", children: [
            newsCount, " " , plural(newsCount, 'новый трек', 'новых трека', 'новых треков'), " в базе"
          ]})
          , _jsx('span', { className: "chev", children: "›"})
        ]})
      )

      , recentTracks.length > 0 && (
        _jsxs('section', { children: [
          _jsxs('div', { className: "section-head", children: [
            _jsx('div', { className: "section-title", children: "Недавно слушал" })
            , _jsx('button', { className: "section-more", onClick: () => onOpen('history'), children: "Все ›"

            })
          ]})
          , _jsx('div', { className: "recent-strip", children: 
            recentTracks.map((t) => (
              _jsxs('button', {

                className: "recent-card",
                onClick: () => onPlayTrack && onPlayTrack(t),
 children: [
                _jsx(Cover, { track: t, size: 116,} )
                , _jsxs('span', { className: "rc-meta", children: [
                  _jsx('span', { className: "rc-title", style: { display: 'block' }, children: 
                    t[2]
                  })
                  , _jsx('span', { className: "rc-art", style: { display: 'block' }, children: 
                    t[1] || '—'
                  })
                ]})
              ]}, t[0])
            ))
          })
        ]})
      )

      , _jsx('div', { className: "section-head", children: 
        _jsx('div', { className: "section-title", children: "Коллекция"})
      })
      , _jsxs('div', { className: "tiles", children: [
        _jsx(Tile, { icon: "heart", title: "Мне нравится" , sub: tracks(likedCount), covers: coverSets.liked || [], onClick: () => onOpen('liked'),} )
        , _jsx(Tile, { icon: "dislike", title: "Мне не нравится"  , sub: tracks(dislikedCount), covers: coverSets.disliked || [], onClick: () => onOpen('disliked'),} )
        , _jsx(Tile, { icon: "clock", title: "Недавно слушал" , sub: tracks(historyCount), covers: coverSets.history || [], onClick: () => onOpen('history'),} )
        , _jsx(Tile, { icon: "music", title: "Яндекс Музыка" , sub: tracks(yandexCount), covers: coverSets.yandex || [], onClick: () => onOpen('yandex'),} )
        , _jsx(Tile, {
          icon: "download",
          title: "Скачано",
          sub: idbOk ? `${tracks(cachedCount)}${cacheMB ? ` · ${cacheMB} МБ` : ''}` : 'недоступно',
          covers: coverSets.cached || [],
          onClick: () => onOpen('cached'),}
        )
        , _jsx(Tile, { icon: "globe", title: "Заказать трек" , sub: localCount ? tracks(localCount) : 'заказ из сети', covers: coverSets.downloaded || [], onClick: () => onOpen('downloaded'),} )
        , _jsx(Tile, { icon: "mic", title: "Исполнители", sub: artists(artistCount), covers: coverSets.artists || [], onClick: () => onOpen('artists'),} )
        , _jsx(Tile, { icon: "library", title: "Все треки" , sub: tracks(trackCount), covers: coverSets.all || [], onClick: () => onOpen('all'),} )
        , folders.map((f) => (
          _jsx(Tile, {

            icon: "folder",
            emoji: f.emoji,
            title: f.name,
            sub: tracks(f.ids.length),
            covers: (coverSets.folders || {})[f.id] || [],
            onClick: () => onOpenFolder(f.id),}, f.id
          )
        ))
        , _jsxs('button', { className: "newfolder", onClick: onNewFolder, children: [
          _jsx('span', { className: "nf-ic", children: 
            _jsx(Icon, { name: "plus", size: 16,} )
          }), "Новая папка"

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
