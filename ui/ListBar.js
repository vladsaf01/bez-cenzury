import {jsxs as _jsxs, jsx as _jsx} from "react/jsx-runtime";// Полоса над списком: «Играть всё» и кнопки, которые зависят от экрана.
export default function ListBar({ count, onPlayAll, children }) {
  return (
    _jsxs('div', { className: "listbar", children: [
      _jsxs('button', { className: "playall", onClick: onPlayAll, children: [
        _jsx('span', { className: "pa-ic", children: "▶"})
        , _jsx('span', { className: "pa-t", children: "Играть всё" })
        , _jsx('span', { className: "pa-n", children: count})
      ]})
      , children
    ]})
  );
}
