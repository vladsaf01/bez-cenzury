import {jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment} from "react/jsx-runtime";// Меню исполнителя: закрепить сверху, а у закреплённых — сдвинуть в списке.
import { letter, tracks } from '../format.js';
import { tileFor } from '../cover.js';
import Icon from './Icon.js';

export default function ArtistSheet({
  name,
  count,
  pinned,
  pos,
  total,
  onClose,
  onPin,
  onUnpin,
  onUp,
  onDown,
  onOpen,
}) {
  const sub = `${tracks(count)}${pinned ? ` · закреплён ${pos + 1} из ${total}` : ''}`;

  return (
    _jsx('div', { className: "sheet-wrap", onClick: onClose, children: 
      _jsxs('div', { className: "sheet", onClick: (e) => e.stopPropagation(), children: [
        _jsxs('div', { className: "sheet-head", children: [
          _jsx('span', { className: "atile", style: { background: tileFor(name) }, children: 
            letter(name)
          })
          , _jsxs('div', { className: "sheet-txt", children: [
            _jsx('div', { className: "sheet-title", children: name})
            , _jsx('div', { className: "sheet-art", children: sub})
          ]})
          , _jsx('button', { className: "sheet-x", 'aria-label': "Закрыть", onClick: onClose, children: 
            _jsx(Icon, { name: "close", size: 16,} )
          })
        ]})

        , _jsxs('div', { className: "menu", children: [
          pinned ? (
            _jsxs(_Fragment, { children: [
              _jsx('div', { className: "menu-h", children: "Позиция среди закреплённых"  })
              , _jsxs('button', { className: "mi", disabled: pos <= 0, onClick: onUp, children: [
                _jsx('span', { className: "mi-t", children: "Выше"})
                , _jsx(Icon, { name: "up", size: 19,} )
              ]})
              , _jsxs('button', { className: "mi", disabled: pos >= total - 1, onClick: onDown, children: [
                _jsx('span', { className: "mi-t", children: "Ниже"})
                , _jsx(Icon, { name: "down", size: 19,} )
              ]})
              , _jsxs('button', { className: "mi", onClick: onUnpin, children: [
                _jsx('span', { className: "mi-t", children: "Открепить"})
                , _jsx(Icon, { name: "pin", size: 19,} )
              ]})
            ]})
          ) : (
            _jsxs('button', { className: "mi", onClick: onPin, children: [
              _jsx('span', { className: "mi-t", children: "Закрепить сверху" })
              , _jsx(Icon, { name: "pin", size: 19,} )
            ]})
          )
          , _jsxs('button', { className: "mi", onClick: onOpen, children: [
            _jsx('span', { className: "mi-t", children: "Открыть исполнителя" })
            , _jsx('span', { className: "chev", children: "›"})
          ]})
          , _jsx('button', { className: "mi", onClick: onClose, children: 
            _jsx('span', { className: "mi-t muted" , children: "Отмена"})
          })
        ]})
      ]})
    })
  );
}
