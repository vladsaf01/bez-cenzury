import {jsxs as _jsxs, jsx as _jsx} from "react/jsx-runtime";// Плитка Коллекции: «Мне нравится», «Скачано», папки — все строки одинаковые.
export default function Tile({ icon, color, title, sub, onClick }) {
  return (
    _jsxs('button', { className: "tile", onClick: onClick, children: [
      _jsx('span', { className: "tile-ic", style: { background: color }, children: 
        icon
      })
      , _jsxs('span', { className: "tile-txt", children: [
        _jsx('span', { className: "tile-title", children: title})
        , _jsx('span', { className: "tile-sub", children: sub})
      ]})
      , _jsx('span', { className: "chev", children: "›"})
    ]})
  );
}
