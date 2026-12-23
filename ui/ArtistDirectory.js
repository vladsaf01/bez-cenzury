import {jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment} from "react/jsx-runtime";// Список исполнителей: закреплённые сверху, алфавитный указатель справа.
import { useEffect, useRef, useState } from 'react';
import { letter } from '../format.js';
import { tileFor } from '../cover.js';
import { useLongPress } from '../hooks/useLongPress.js';
import { artistPhotoUrl, findArtistPhoto, readArtistPhoto } from '../externalArtists.js';

// Все цифры — одна группа «#», иначе указатель распухает.
const group = (name) => (/[0-9]/.test(letter(name)) ? '#' : letter(name));

function ArtistAvatar({ name }) {
  const [url, setUrl] = useState(() => artistPhotoUrl(name));

  useEffect(() => {
    setUrl(artistPhotoUrl(name));
    const onPhoto = (e) => {
      if (!e || e.detail === undefined || e.detail === name) setUrl(artistPhotoUrl(name));
    };
    window.addEventListener('artistphoto', onPhoto);
    return () => window.removeEventListener('artistphoto', onPhoto);
  }, [name]);

  if (url) {
    return (
      _jsx('img', {
        className: "atile atile-img" ,
        src: url,
        alt: "",
        loading: "lazy",
        onError: () => setUrl(null),}
      )
    );
  }
  return (
    _jsx('span', { className: "atile", style: { background: tileFor(name) }, children: 
      letter(name)
    })
  );
}

function ArtistRow({ name, count, onClick, onDown, onUp, onLong }) {
  return (
    _jsxs('button', {
      className: "arow",
      'data-letter': group(name),
      'data-name': name,
      onClick: onClick,
      onPointerDown: onDown,
      onPointerUp: onUp,
      onPointerLeave: onUp,
      onPointerCancel: onUp,
      onContextMenu: (e) => {
        e.preventDefault();
        onLong();
      },
 children: [
      _jsx(ArtistAvatar, { name: name,} )
      , _jsx('span', { className: "aname", children: name})
      , _jsx('span', { className: "acount", children: count})
    ]})
  );
}

export default function ArtistDirectory({ first, rest, onPick, onLongPress }) {
  const items = [...first, ...rest];
  // Долгое нажатие открывает меню исполнителя; тап, который его закрыл, не открывает экран.
  const press = useLongPress((name) => onLongPress && onLongPress(name));
  const tap = (name) => {
    if (press.wasLong()) return;
    onPick(name);
  };
  // Указатель — по алфавитному списку: закреплённые идут сверху и в него не входят.
  const letters = [...new Set(rest.map(([name]) => group(name)))];
  const scrubRef = useRef(null);
  const dragging = useRef(false);

  // Фото грузим только для видимых строк — в списке 892 артиста, сеть не забиваем.
  useEffect(() => {
    let timer = null;
    const check = () => {
      try {
        const rows = document.querySelectorAll('.list .arow[data-name]');
        const vh = window.innerHeight || 0;
        rows.forEach((el) => {
          const r = el.getBoundingClientRect();
          if (r.bottom < -300 || r.top > vh + 300) return;
          const name = el.dataset.name;
          if (!name || readArtistPhoto(name)) return;
          findArtistPhoto(name).catch(() => {});
        });
      } catch (e) {}
    };
    const later = () => {
      if (timer) return;
      timer = setTimeout(() => {
        timer = null;
        check();
      }, 150);
    };
    check();
    const initial = setTimeout(check, 400);
    window.addEventListener('scroll', later, { passive: true });
    window.addEventListener('resize', later);
    return () => {
      if (timer) clearTimeout(timer);
      clearTimeout(initial);
      window.removeEventListener('scroll', later);
      window.removeEventListener('resize', later);
    };
  }, [first, rest]);

  const pickAt = (clientY) => {
    const el = scrubRef.current;
    if (!el) return;
    const box = el.getBoundingClientRect();
    const k = Math.max(0, Math.min(letters.length - 1, Math.floor(((clientY - box.top) / box.height) * letters.length)));
    const hit = document.querySelector(`.list .arow[data-letter="${letters[k]}"]`);
    if (hit) hit.scrollIntoView({ block: 'start' });
  };

  const groups = [
    first.length ? { title: 'Закреплённые', items: first } : null,
    { title: first.length ? 'Все остальные' : null, items: rest },
  ].filter(Boolean);

  return (
    _jsxs(_Fragment, { children: [
      groups.map((g) => (
        _jsxs('div', { children: [
          g.title && _jsx('div', { className: "group", children: g.title})
          , g.items.map(([name, n]) => (
            _jsx(ArtistRow, {

              name: name,
              count: n,
              onClick: () => tap(name),
              onDown: () => press.onDown(name),
              onUp: press.onUp,
              onLong: () => onLongPress && onLongPress(name),}, name
            )
          ))
        ]}, g.title || 'rest')
      ))

      , items.length === 0 && _jsx('p', { className: "hint", children: "Такого исполнителя в базе нет."    })

      , letters.length > 10 && (
        _jsx('div', {
          className: "scrub",
          ref: scrubRef,
          onPointerDown: (e) => {
            dragging.current = true;
            try {
              e.currentTarget.setPointerCapture(e.pointerId);
            } catch (err) {}
            pickAt(e.clientY);
          },
          onPointerMove: (e) => {
            if (dragging.current) pickAt(e.clientY);
          },
          onPointerUp: () => {
            dragging.current = false;
          },
          onPointerCancel: () => {
            dragging.current = false;
          },
 children: 
          letters.map((l) => (
            _jsx('span', { children: l}, l)
          ))
        })
      )
    ]})
  );
}
