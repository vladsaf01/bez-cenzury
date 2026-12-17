import {jsx as _jsx, jsxs as _jsxs} from "react/jsx-runtime";// Компактное меню папок по долгому нажатию на сердечко.
import Icon from './Icon.js';

export default function LikeFolderMenu({ track, folders, liked, onPick, onClose }) {
  if (!track) return null;
  return (
    _jsx('div', { className: "like-menu-wrap", onClick: onClose, children: 
      _jsxs('div', { className: "like-menu", onClick: (e) => e.stopPropagation(), role: "dialog", 'aria-label': "Папки трека" , children: [
        _jsxs('div', { className: "like-menu-head", children: [
          _jsxs('div', { className: "like-menu-txt", children: [
            _jsx('div', { className: "like-menu-title", children: track[2]})
            , _jsx('div', { className: "like-menu-art", children: track[1] || '—'})
          ]})
          , _jsx('button', { className: "sheet-x", 'aria-label': "Закрыть", onClick: onClose, children: 
            _jsx(Icon, { name: "close", size: 15,} )
          })
        ]})
        , _jsx('div', { className: "like-folder-grid", children: 
          folders.map((f) => {
            const active = f.liked ? liked : f.ids.includes(track[0]);
            return (
              _jsxs('button', {

                className: `like-folder${active ? ' on' : ''}`,
                onClick: () => onPick(f),
                'aria-pressed': active,
 children: [
                _jsx('span', { className: "lf-emoji", children: f.emoji || '📁'})
                , _jsx('span', { className: "lf-name", children: f.name})
                , _jsx('span', { className: "lf-check", 'aria-hidden': "true", children: 
                  active ? '✓' : ''
                })
              ]}, f.id)
            );
          })
        })
      ]})
    })
  );
}
