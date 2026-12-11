import {jsxs as _jsxs, jsx as _jsx} from "react/jsx-runtime";// Каркас экрана списка: назад, название, поиск и прокручиваемое содержимое.
export default function ListScreen({
  title,
  count,
  query,
  onQuery,
  placeholder,
  onBack,
  onFolderMenu,
  swipe,
  children,
}) {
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

      , _jsx('div', { className: "searchwrap", children: 
        _jsx('input', {
          className: "search",
          type: "search",
          value: query,
          placeholder: placeholder,
          onChange: (e) => onQuery(e.target.value),}
        )
      })

      , _jsx('div', { className: "list", children: children})
    ]})
  );
}
