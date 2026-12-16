import {jsxs as _jsxs, jsx as _jsx} from "react/jsx-runtime";// Каркас экрана списка: назад, название, поиск, категории и прокручиваемое содержимое.
import { useState } from 'react';

export default function ListScreen({
  title,
  count,
  query,
  onQuery,
  placeholder,
  onBack,
  onFolderMenu,
  onCommit,
  recents = [],
  onPickRecent,
  onClearRecents,
  chips,
  header,
  swipe,
  children,
}) {
  const [focused, setFocused] = useState(false);
  const empty = !String(query || '').trim();
  return (
    _jsxs('div', { className: "screen", ...swipe, children: [
      _jsxs('div', { className: "nav", children: [
        _jsx('button', { className: "iconbtn", onClick: onBack, 'aria-label': "Назад", children: "‹"

        })
        , _jsx('div', { className: "nav-title", children: title})
        , onFolderMenu && (
          _jsx('button', { className: "iconbtn", 'aria-label': "Действия с папкой"  , onClick: onFolderMenu, children: "⋯"

          })
        )
        , _jsx('div', { className: "nav-count", children: count})
      ]})

      , header

      , _jsx('div', { className: "searchwrap", children: 
        _jsx('input', {
          className: "search",
          type: "search",
          value: query,
          placeholder: placeholder,
          onChange: (e) => onQuery(e.target.value),
          onFocus: () => setFocused(true),
          onBlur: (e) => {
            setFocused(false);
            if (onCommit) onCommit(e.target.value);
          },
          onKeyDown: (e) => {
            if (e.key === 'Enter') {
              if (onCommit) onCommit(e.currentTarget.value);
              e.currentTarget.blur();
            }
          },}
        )
      })

      , empty && chips

      , empty && focused && recents.length > 0 && (
        _jsxs('div', { className: "recents", children: [
          _jsxs('div', { className: "recents-head", children: [
            _jsx('span', { children: "Последние запросы" })
            , _jsx('button', { className: "recents-clear", onClick: onClearRecents, children: "Очистить"

            })
          ]})
          , _jsx('div', { className: "recents-list", children: 
            recents.map((r) => (
              _jsx('button', { className: "recent-chip", onClick: () => onPickRecent(r), children: 
                r
              }, r)
            ))
          })
        ]})
      )

      , _jsx('div', { className: "list", children: children})
    ]})
  );
}
