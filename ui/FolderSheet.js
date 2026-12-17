import {jsx as _jsx, jsxs as _jsxs} from "react/jsx-runtime";// Меню папки: изменить название/эмодзи или удалить. Треки при удалении не трогаем.
import Icon from './Icon.js';

export default function FolderSheet({ name, emoji, count, onClose, onEdit, onDelete }) {
  return (
    _jsx('div', { className: "sheet-wrap", onClick: onClose, children: 
      _jsxs('div', { className: "sheet", onClick: (e) => e.stopPropagation(), children: [
        _jsxs('div', { className: "sheet-head", children: [
          _jsx('span', { className: "folder-sheet-emoji", 'aria-hidden': "true", children: emoji || '📁'})
          , _jsxs('div', { className: "sheet-txt", children: [
            _jsx('div', { className: "sheet-title", children: name})
            , _jsxs('div', { className: "sheet-art", children: [count, " в папке"  ]})
          ]})
          , _jsx('button', { className: "sheet-x", 'aria-label': "Закрыть", onClick: onClose, children: 
            _jsx(Icon, { name: "close", size: 16,} )
          })
        ]})

        , _jsxs('div', { className: "menu", children: [
          _jsxs('button', { className: "mi", onClick: onEdit, children: [
            _jsx('span', { className: "mi-t", children: "Изменить название и эмодзи"   })
            , _jsx(Icon, { name: "edit", size: 19,} )
          ]})
          , _jsxs('button', { className: "mi danger" , onClick: onDelete, children: [
            _jsx('span', { className: "mi-t", children: "Удалить папку" })
            , _jsx(Icon, { name: "trash", size: 19,} )
          ]})
          , _jsx('button', { className: "mi", onClick: onClose, children: 
            _jsx('span', { className: "mi-t muted" , children: "Отмена"})
          })
        ]})
      ]})
    })
  );
}
