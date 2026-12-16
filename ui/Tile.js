import {jsxs as _jsxs, jsx as _jsx} from "react/jsx-runtime";// Плитка коллекции: реальные обложки треков (мозаика) или SVG-иконка на фирменном градиенте.
import Cover from '../cover.js';
import Icon from './Icon.js';

export default function Tile({ icon, covers = [], title, sub, onClick }) {
  const list = covers.slice(0, 4);
  const n = list.length;
  return (
    _jsxs('button', { className: "tile", onClick: onClick, children: [
      n > 0 ? (
        _jsx('span', { className: `tile-art tile-mosaic c${n}`, children: 
          list.map((t) => (
            _jsx(Cover, { track: t, size: 18,}, t[0] )
          ))
        })
      ) : (
        _jsx('span', { className: "tile-art tile-fallback" , children: 
          _jsx(Icon, { name: icon, size: 18,} )
        })
      )
      , _jsxs('span', { className: "tile-txt", children: [
        _jsx('span', { className: "tile-title", children: title})
        , _jsx('span', { className: "tile-sub", children: sub})
      ]})
    ]})
  );
}
