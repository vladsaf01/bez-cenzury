import {jsxs as _jsxs, jsx as _jsx} from "react/jsx-runtime";// Кнопки строки и плеера: сердечко, дизлайк, скачивание, «⋯».
import { useState } from 'react';
import Icon from './Icon.js';

export function Heart({ on, big, onClick }) {
  const [burst, setBurst] = useState(0);
  return (
    _jsxs('button', {
      className: `heart${on ? ' on' : ''}${big ? ' big' : ''}`,
      'aria-label': on ? 'Убрать из «Мне нравится»' : 'В «Мне нравится»',
      onClick: (e) => {
        e.stopPropagation();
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
