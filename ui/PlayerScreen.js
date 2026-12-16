import {jsxs as _jsxs, jsx as _jsx} from "react/jsx-runtime";// Полный плеер: обложка с живым фоном, перемотка, кнопки, сердечко и скачивание.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import Cover, { tileFor } from '../cover.js';
import { clock } from '../format.js';
import Icon from './Icon.js';
import { CacheButton, Heart } from './Buttons.js';

export default function PlayerScreen({
  track,
  from,
  playing,
  loading,
  pos,
  dur,
  queueCount,
  liked,
  cached,
  cacheBusy,
  idbOk,
  onClose,
  onMenu,
  onSeek,
  onPrev,
  onNext,
  onToggle,
  shuffle,
  repeat,
  onToggleShuffle,
  onCycleRepeat,
  onLike,
  onCache,
}) {
  const size =
    typeof window !== 'undefined' ? Math.min(320, Math.max(200, window.innerWidth - 64)) : 300;

  const frameRef = useRef(null);
  const closeTimer = useRef(0);
  const [rect, setRect] = useState(null);
  const [settled, setSettled] = useState(!from);
  const [coverSrc, setCoverSrc] = useState(null);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragStart = useRef(0);

  // Обложка стартует в размере мини-плеера и вырастает на место.
  useLayoutEffect(() => {
    const el = frameRef.current;
    if (el) setRect(el.getBoundingClientRect());
    if (!from) {
      setSettled(true);
      return;
    }
    const id = requestAnimationFrame(() => requestAnimationFrame(() => setSettled(true)));
    return () => cancelAnimationFrame(id);
  }, [from]);

  useEffect(() => () => clearTimeout(closeTimer.current), []);

  const repeatText =
    repeat === 'one' ? 'Повтор одного' : repeat === 'all' ? 'Повтор списка' : 'Повтор';
  const repeatAria =
    repeat === 'one'
      ? 'Повтор одного трека включён'
      : repeat === 'all'
        ? 'Повтор списка включён'
        : 'Повтор выключен';

  const pDown = (e) => {
    dragStart.current = e.clientY;
    setDragging(true);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (err) {}
  };
  const pMove = (e) => {
    if (!dragging) return;
    setDragY(Math.max(0, e.clientY - dragStart.current));
  };
  const pUp = () => {
    if (!dragging) return;
    setDragging(false);
    if (dragY > 90) requestClose();
    else setDragY(0);
  };

  const requestClose = () => {
    if (!from) {
      onClose();
      return;
    }
    setSettled(false);
    clearTimeout(closeTimer.current);
    closeTimer.current = setTimeout(onClose, 380);
  };

  let fly = { transform: 'none', transition: 'transform 0.42s cubic-bezier(0.2, 0.8, 0.2, 1)' };
  if (from && rect && !settled) {
    const r = rect;
    const s = Math.max(0.05, from.width / r.width);
    const dx = from.left + from.width / 2 - (r.left + r.width / 2);
    const dy = from.top + from.height / 2 - (r.top + r.height / 2);
    fly = { transform: `translate(${dx}px, ${dy}px) scale(${s})`, transition: 'none' };
  }

  return (
    _jsxs('div', {
      className: "pscreen",
      style: {
        transform: dragY ? `translateY(${dragY}px)` : undefined,
        opacity: dragY ? Math.max(0.35, 1 - dragY / 700) : undefined,
        transition: dragging ? 'none' : 'transform 0.3s ease, opacity 0.3s ease',
      },
 children: [
      _jsx('div', {
        className: "ps-bg",
        style: { backgroundImage: coverSrc ? `url(${coverSrc})` : tileFor(track[1] || track[2]) },}
      )

      , _jsxs('div', { className: "ps-top", children: [
        _jsx('button', { className: "iconbtn", onClick: requestClose, 'aria-label': "Свернуть", children: "⌄"

        })
        , _jsxs('div', { className: "ps-label", children: ["Сейчас играет" , queueCount ? ` · в очереди ${queueCount}` : '']})
        , _jsx('button', { className: "ps-more", 'aria-label': "Действия с треком"  , onClick: onMenu, children: "⋯"

        })
      ]})

      , _jsx('div', {
        className: "ps-cover",
        onPointerDown: pDown,
        onPointerMove: pMove,
        onPointerUp: pUp,
        onPointerCancel: pUp,
 children: 
        _jsxs('div', { className: "ps-frame", ref: frameRef, style: { width: size, height: size, ...fly }, children: [
          _jsx(Cover, { track: track, size: size, onReady: setCoverSrc,} )
          , loading && (
            _jsx('svg', { className: "coverarc", viewBox: "0 0 100 100"   , 'aria-hidden': "true", children: 
              _jsx('circle', { cx: "50", cy: "50", r: "47", pathLength: "100", strokeDasharray: "26 74" ,} )
            })
          )
        ]})
      })

      , _jsxs('div', { className: "ps-text", children: [
        _jsx('div', { className: "ps-title", children: track[2]})
        , _jsx('div', { className: "ps-art", children: track[1] || '—'})
      ]})

      , _jsx('input', {
        className: "seek",
        type: "range",
        min: "0",
        max: dur || 1,
        step: "1",
        value: Math.min(pos, dur || 1),
        onChange: (e) => onSeek(Number(e.target.value)),}
      )
      , _jsxs('div', { className: "time", children: [
        _jsx('span', { children: clock(pos)})
        , _jsx('span', { children: clock(dur)})
      ]})

      , _jsxs('div', { className: "ps-controls", children: [
        _jsx('button', { className: "ps-btn", onClick: onPrev, 'aria-label': "Предыдущий", children: 
          _jsx(Icon, { name: "prev", size: 22,} )
        })
        , _jsx('button', { className: "ps-main", onClick: onToggle, 'aria-label': playing ? 'Пауза' : 'Играть', children: 
          loading ? '…' : _jsx(Icon, { name: playing ? 'pause' : 'play', size: 26,} )
        })
        , _jsx('button', { className: "ps-btn", onClick: onNext, 'aria-label': "Следующий", children: 
          _jsx(Icon, { name: "next", size: 22,} )
        })
      ]})

      , _jsxs('div', { className: "ps-actions", children: [
        _jsx(Heart, { on: liked, big: true, onClick: onLike,} )
        , _jsx(CacheButton, { on: cached, busy: cacheBusy, enabled: idbOk, onClick: onCache,} )
      ]})

      , _jsxs('div', { className: "ps-extras", children: [
        _jsxs('button', {
          className: `ps-pill${repeat !== 'off' ? ' on' : ''}`,
          onClick: onCycleRepeat,
          'aria-label': repeatAria,
          'aria-pressed': repeat !== 'off',
 children: [
          _jsx(Icon, { name: "repeat", size: 18,} )
          , _jsx('span', { children: repeatText})
        ]})
        , _jsxs('button', {
          className: `ps-pill${shuffle ? ' on' : ''}`,
          onClick: onToggleShuffle,
          'aria-label': shuffle ? 'Перемешивание включено' : 'Перемешивание выключено',
          'aria-pressed': shuffle,
 children: [
          _jsx(Icon, { name: "shuffle", size: 18,} )
          , _jsx('span', { children: "Перемешать"})
        ]})
      ]})
    ]})
  );
}
