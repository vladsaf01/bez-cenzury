import {jsxs as _jsxs, jsx as _jsx} from "react/jsx-runtime";// Мини-плеер внизу: обложка, название (бегущей строкой, если длинное), пауза, следующий.
import { useEffect, useRef, useState } from 'react';
import Cover from '../cover.js';
import Icon from './Icon.js';

export default function PlayerBar({ track, playing, loading, fromCache, coverRef, onOpen, onToggle, onNext }) {
  const nameRef = useRef(null);
  const [shift, setShift] = useState(0);

  useEffect(() => {
    const el = nameRef.current;
    const box = el && el.parentElement;
    setShift(box ? Math.max(0, Math.round(el.scrollWidth - box.clientWidth)) : 0);
  }, [track[2], fromCache]);

  return (
    _jsxs('div', { className: "bar", onClick: onOpen, children: [
      _jsx('span', { className: "bar-cover", ref: coverRef, children: 
        _jsx(Cover, { track: track, size: 42,} )
      })
      , _jsxs('div', { className: "bar-txt", children: [
        _jsx('div', { className: "bar-name", children: 
          _jsx('span', {
            ref: nameRef,
            className: shift > 2 ? 'mqtxt' : '',
            style: shift > 2 ? { '--shift': `-${shift}px` } : undefined,
 children: 
            track[2]
          })
        })
        , _jsxs('div', { className: "bar-art", children: [
          track[1] || '—'
          , fromCache ? ' · оффлайн' : ''
        ]})
      ]})
      , _jsx('button', {
        className: "bar-btn",
        'aria-label': playing ? 'Пауза' : 'Играть',
        onClick: (e) => {
          e.stopPropagation();
          onToggle();
        },
 children: 
        loading ? '…' : _jsx(Icon, { name: playing ? 'pause' : 'play', size: 18,} )
      })
      , _jsx('button', {
        className: "bar-btn",
        'aria-label': "Следующий",
        onClick: (e) => {
          e.stopPropagation();
          onNext();
        },
 children: 
        _jsx(Icon, { name: "next", size: 18,} )
      })
    ]})
  );
}
