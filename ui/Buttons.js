import {jsxs as _jsxs, jsx as _jsx} from "react/jsx-runtime";// Кнопки строки и плеера: сердечко, дизлайк, скачивание, «⋯».
import { useEffect, useRef, useState } from 'react';
import { PRESS_MS } from '../constants.js';
import Icon from './Icon.js';

export function Heart({ on, big, onClick, onLongPress }) {
  const [burst, setBurst] = useState(0);
  const timer = useRef(0);
  const suppressClick = useRef(false);

  useEffect(() => () => clearTimeout(timer.current), []);

  const clear = () => {
    clearTimeout(timer.current);
    timer.current = 0;
  };
  const down = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    e.stopPropagation();
    clear();
    suppressClick.current = false;
    if (!onLongPress) return;
    timer.current = setTimeout(() => {
      timer.current = 0;
      suppressClick.current = true;
      try {
        if (navigator.vibrate) navigator.vibrate(8);
      } catch (err) {}
      onLongPress();
    }, PRESS_MS);
  };
  const up = (e) => {
    e.stopPropagation();
    clear();
  };
  const cancel = () => clear();

  return (
    _jsxs('button', {
      className: `heart${on ? ' on' : ''}${big ? ' big' : ''}`,
      'aria-label': on ? 'Убрать из «Мне нравится»' : 'В «Мне нравится»',
      'aria-pressed': on,
      onPointerDown: down,
      onPointerUp: up,
      onPointerCancel: cancel,
      onPointerLeave: cancel,
      onContextMenu: (e) => {
        e.preventDefault();
        e.stopPropagation();
      },
      onClick: (e) => {
        e.stopPropagation();
        if (suppressClick.current) {
          suppressClick.current = false;
          e.preventDefault();
          return;
        }
        if (!on) setBurst((n) => n + 1);
        onClick();
      },
 children: [
      burst > 0 && on && (
        _jsx('span', { className: "sparks", 'aria-hidden': "true", children: 
          Array.from({ length: 6 }).map((_, k) => (
            _jsx('b', { style: { '--a': `${k * 60}deg` },}, k )
          ))
        }, burst)
      )
      , on ? '♥' : '♡'
    ]})
  );
}

export function DislikeButton({ on, big, onClick }) {
  return (
    _jsx('button', {
      className: `dislike${on ? ' on' : ''}${big ? ' big' : ''}`,
      'aria-label': on ? 'Убрать из «Мне не нравится»' : 'Мне не нравится',
      'aria-pressed': on,
      onClick: (e) => {
        e.stopPropagation();
        onClick();
      },
 children: 
      _jsx(Icon, { name: "dislike", size: big ? 24 : 19,} )
    })
  );
}

export function CacheButton({ on, busy, enabled, onClick }) {
  if (!enabled) return null;
  return (
    _jsx('button', {
      className: `cachebtn${on ? ' on' : ''}`,
      'aria-label': on ? 'Убрать с телефона' : 'Скачать на телефон',
      onClick: (e) => {
        e.stopPropagation();
        if (!busy) onClick();
      },
 children: 
      busy ? '…' : on ? '✓' : '↓'
    })
  );
}

export function MoreButton({ onClick }) {
  return (
    _jsx('button', {
      className: "morebtn",
      'aria-label': "Действия с треком"  ,
      onClick: (e) => {
        e.stopPropagation();
        onClick();
      },
 children: "⋯"

    })
  );
}
