import {jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment} from "react/jsx-runtime"; function _nullishCoalesce(lhs, rhsFn) { if (lhs != null) { return lhs; } else { return rhsFn(); } } function _optionalChain(ops) { let lastAccessLHS = undefined; let value = ops[0]; let i = 1; while (i < ops.length) { const op = ops[i]; const fn = ops[i + 1]; i += 2; if ((op === 'optionalAccess' || op === 'optionalCall') && value == null) { return undefined; } if (op === 'access' || op === 'optionalAccess') { lastAccessLHS = value; value = fn(value); } else if (op === 'call' || op === 'optionalCall') { value = fn((...args) => value.call(lastAccessLHS, ...args)); lastAccessLHS = undefined; } } return value; }// Полный плеер: обложка на атмосферном фоне, звуковая волна-прогресс, управление, лайк/дизлайк/скачивание и очередь.
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import Cover, { tileFor } from '../cover.js';
import { clock, letter } from '../format.js';
import Icon from './Icon.js';
import { CacheButton, DislikeButton, Heart } from './Buttons.js';

const BARS = 58;

// Звуковая волна: высота столбиков детерминирована для трека, а прогресс — реальный (pos/dur).
// Нажатие и перетаскивание перематывают трек.
function Waveform({ pos, dur, seed, onSeek }) {
  const ref = useRef(null);
  const [preview, setPreview] = useState(null);
  const dragging = useRef(false);

  const bars = useMemo(() => {
    let h = 0;
    const s = String(seed || '0');
    for (let i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) | 0;
    const out = [];
    for (let i = 0; i < BARS; i++) {
      h = (h * 1103515245 + 12345) | 0;
      const r = ((h >>> 16) & 255) / 255;
      out.push(0.22 + r * 0.78);
    }
    return out;
  }, [seed]);

  const total = dur && isFinite(dur) && dur > 0 ? dur : 0;
  const real = total ? Math.max(0, Math.min(1, pos / total)) : 0;
  const frac = preview != null ? preview : real;

  const fracAt = (clientX) => {
    const el = ref.current;
    if (!el) return 0;
    const r = el.getBoundingClientRect();
    return Math.max(0, Math.min(1, (clientX - r.left) / r.width));
  };

  const down = (e) => {
    if (!total) return;
    dragging.current = true;
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (err) {}
    setPreview(fracAt(e.clientX));
  };
  const move = (e) => {
    if (!dragging.current || !total) return;
    setPreview(fracAt(e.clientX));
  };
  const up = (e) => {
    if (!dragging.current) return;
    dragging.current = false;
    const f = preview != null ? preview : fracAt(e.clientX);
    setPreview(null);
    if (total && onSeek) onSeek(f * total);
  };
  const cancel = () => {
    dragging.current = false;
    setPreview(null);
  };

  return (
    _jsx('div', {
      ref: ref,
      className: "waveform",
      role: "slider",
      tabIndex: 0,
      'aria-label': "Позиция воспроизведения" ,
      'aria-valuemin': 0,
      'aria-valuemax': Math.round(total),
      'aria-valuenow': Math.round(Math.min(pos, total || 0)),
      onPointerDown: down,
      onPointerMove: move,
      onPointerUp: up,
      onPointerCancel: cancel,
      onKeyDown: (e) => {
        if (!total || !onSeek) return;
        if (e.key === 'ArrowRight') onSeek(Math.min(total, pos + 5));
        else if (e.key === 'ArrowLeft') onSeek(Math.max(0, pos - 5));
      },
 children: 
      bars.map((h, i) => (
        _jsx('span', {

          className: `wf-bar${i / BARS <= frac ? ' on' : ''}`,
          style: { height: `${Math.round(h * 100)}%` },}, i
        )
      ))
    })
  );
}

const QUEUE_HOLD_MS = 340;
const QUEUE_CANCEL_PX = 8;

function QueueSheet({ items, currentId, onClose, onRemove, onMove, onMoveTo, onSelect }) {
  const [drag, setDrag] = useState(null);
  const sheetRef = useRef(null);
  const listRef = useRef(null);
  const pressRef = useRef(null);
  const dragRef = useRef(null);
  const holdTimer = useRef(0);
  const autoTimer = useRef(0);
  const suppressClick = useRef(false);
  const cleanupRef = useRef(null);
  const propsRef = useRef({});
  propsRef.current = { items, onMoveTo, onSelect };

  const clearTimer = () => {
    clearTimeout(holdTimer.current);
    holdTimer.current = 0;
  };

  const clearAuto = () => {
    clearInterval(autoTimer.current);
    autoTimer.current = 0;
  };

  const clearListeners = () => {
    if (cleanupRef.current) {
      cleanupRef.current();
      cleanupRef.current = null;
    }
  };

  useEffect(
    () => () => {
      clearTimer();
      clearAuto();
      clearListeners();
    },
    [],
  );

  const computeTarget = (clientY) => {
    const dr = dragRef.current;
    const listEl = listRef.current;
    if (!dr || !listEl) return dr ? dr.to : 0;
    const contentY = clientY - listEl.getBoundingClientRect().top;
    let best = 0;
    let bestDist = Infinity;
    for (let i = 0; i < dr.centers.length; i++) {
      const d = Math.abs(contentY - dr.centers[i]);
      if (d < bestDist) {
        bestDist = d;
        best = i;
      }
    }
    return Math.max(0, Math.min(dr.centers.length - 1, best));
  };

  const updateDrag = (clientY) => {
    const dr = dragRef.current;
    if (!dr) return;
    dr.lastClientY = clientY;
    const sheet = sheetRef.current;
    const scrollDelta = sheet ? sheet.scrollTop - dr.startScroll : 0;
    const dy = clientY - dr.startY + scrollDelta;
    const to = computeTarget(clientY);
    const lineTop = Math.max(0, (_nullishCoalesce(dr.centers[to], () => ( 0))) - dr.height / 2);
    dr.to = to;
    dr.lastDy = dy;
    setDrag({ from: dr.from, to, dy, height: dr.height, lineTop });
  };

  const activateDrag = () => {
    const press = pressRef.current;
    if (!press) return;
    const listEl = listRef.current;
    if (!listEl) return;
    const rowEls = [...listEl.querySelectorAll('.qrow')];
    const listRect = listEl.getBoundingClientRect();
    const centers = rowEls.map((el) => {
      const r = el.getBoundingClientRect();
      return r.top + r.height / 2 - listRect.top;
    });
    const rect = _optionalChain([rowEls, 'access', _ => _[press.index], 'optionalAccess', _2 => _2.getBoundingClientRect, 'call', _3 => _3()]) || press.rect;
    const height = rect ? rect.height : 60;
    const sheet = sheetRef.current;
    dragRef.current = {
      from: press.index,
      to: press.index,
      startY: press.startY,
      startX: press.startX,
      height,
      centers,
      startScroll: sheet ? sheet.scrollTop : 0,
      lastClientY: press.startY,
      lastDy: 0,
    };
    press.active = true;
    suppressClick.current = true;
    setDrag({
      from: press.index,
      to: press.index,
      dy: 0,
      height,
      lineTop: Math.max(0, (_nullishCoalesce(centers[press.index], () => ( 0))) - height / 2),
    });
    clearAuto();
    autoTimer.current = setInterval(() => {
      const dr = dragRef.current;
      const sh = sheetRef.current;
      if (!dr || !sh) return;
      const box = sh.getBoundingClientRect();
      let delta = 0;
      if (dr.lastClientY < box.top + 72) delta = -32;
      else if (dr.lastClientY > box.bottom - 72) delta = 32;
      if (!delta) return;
      const before = sh.scrollTop;
      sh.scrollTop = Math.max(0, sh.scrollTop + delta);
      if (sh.scrollTop !== before) updateDrag(dr.lastClientY);
    }, 16);
  };

  const finish = (cancelled) => {
    clearTimer();
    clearAuto();
    clearListeners();
    const press = pressRef.current;
    const dr = dragRef.current;
    pressRef.current = null;
    dragRef.current = null;
    if (dr) {
      let dest = dr.to;
      const sh = sheetRef.current;
      if (sh && dr.lastClientY != null) {
        const box = sh.getBoundingClientRect();
        if (dr.lastClientY <= box.top + 16) dest = 0;
        else if (dr.lastClientY >= box.bottom - 16) dest = dr.centers.length - 1;
      }
      suppressClick.current = true;
      if (!cancelled && dest !== dr.from) {
        const moveFn = propsRef.current.onMoveTo;
        if (moveFn) moveFn(dr.from, dest);
      }
      setTimeout(() => {
        suppressClick.current = false;
      }, 260);
      setDrag(null);
      return;
    }
    if (press && !cancelled && !press.active) {
      suppressClick.current = true;
      const select = propsRef.current.onSelect;
      if (select) select(press.index, press.item);
      setTimeout(() => {
        suppressClick.current = false;
      }, 260);
    }
  };

  const startPress = (e, index, item) => {
    if (e.target && e.target.closest && e.target.closest('button')) return;
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    clearTimer();
    clearListeners();
    const rowEl = e.currentTarget;
    pressRef.current = {
      index,
      item,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      rect: rowEl.getBoundingClientRect(),
      active: false,
    };
    suppressClick.current = false;
    const move = (ev) => {
      const press = pressRef.current;
      if (!press) return;
      if (!press.active) {
        const dx = ev.clientX - press.startX;
        const dy = ev.clientY - press.startY;
        if (Math.max(Math.abs(dx), Math.abs(dy)) > QUEUE_CANCEL_PX) finish(true);
        return;
      }
      if (ev.cancelable) ev.preventDefault();
      updateDrag(ev.clientY);
    };
    const up = () => finish(false);
    const cancel = () => finish(true);
    const preventTouch = (ev) => {
      if (dragRef.current && ev.cancelable) ev.preventDefault();
    };
    window.addEventListener('pointermove', move, { passive: false });
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    document.addEventListener('touchmove', preventTouch, { passive: false });
    cleanupRef.current = () => {
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      document.removeEventListener('touchmove', preventTouch);
    };
    holdTimer.current = setTimeout(activateDrag, QUEUE_HOLD_MS);
  };

  const rowClick = (e, pos, item) => {
    if (e.target && e.target.closest && e.target.closest('button')) return;
    if (suppressClick.current) {
      suppressClick.current = false;
      e.preventDefault();
      return;
    }
    if (onSelect) onSelect(pos, item);
  };

  return (
    _jsx('div', { className: "sheet-wrap qsheet" , onClick: onClose, children: 
      _jsxs('div', { className: "sheet", ref: sheetRef, onClick: (e) => e.stopPropagation(), children: [
        _jsxs('div', { className: "sheet-head", children: [
          _jsxs('div', { className: "sheet-txt", children: [
            _jsx('div', { className: "sheet-title", children: "Очередь"})
            , _jsx('div', { className: "sheet-art", children: items.length ? `${items.length}` : 'пусто'})
          ]})
          , _jsx('button', { className: "sheet-x", 'aria-label': "Закрыть", onClick: onClose, children: 
            _jsx(Icon, { name: "close", size: 16,} )
          })
        ]})
        , items.length === 0 ? (
          _jsx('div', { className: "menu", children: 
            _jsx('p', { className: "hint q-empty" , children: "Очередь пуста" })
          })
        ) : (
          _jsxs('div', { className: `menu qlist${drag ? ' q-dragging' : ''}`, ref: listRef, children: [
            drag ? _jsx('div', { className: "q-drop-line", style: { top: `${drag.lineTop}px` },} ) : null
            , items.map((item, pos) => {
              const t = item.track;
              const isDragged = drag && drag.from === pos;
              const shifted =
                drag &&
                ((drag.to > drag.from && pos > drag.from && pos <= drag.to) ||
                  (drag.to < drag.from && pos >= drag.to && pos < drag.from));
              const style = isDragged
                ? { transform: `translateY(${drag.dy}px) scale(0.965)` }
                : shifted
                  ? { transform: `translateY(${drag.to > drag.from ? -drag.height : drag.height}px)` }
                  : undefined;
              return (
                _jsxs('div', {

                  className: `qrow${item.id === currentId ? ' current' : ''}${isDragged ? ' dragging' : ''}${shifted ? ' shifting' : ''}`,
                  style: style,
                  role: "button",
                  tabIndex: 0,
                  onPointerDown: (e) => startPress(e, pos, item),
                  onClick: (e) => rowClick(e, pos, item),
                  onKeyDown: (e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      if (onSelect) onSelect(pos, item);
                    }
                  },
 children: [
                  t ? (
                    _jsx(Cover, { track: t, size: 42,} )
                  ) : (
                    _jsx('div', {
                      className: "cover ph" ,
                      style: {
                        width: 42,
                        height: 42,
                        borderRadius: 8,
                        background: tileFor(item.id),
                        fontSize: 12,
                      },
 children: 
                      letter(item.id)
                    })
                  )
                  , _jsxs('div', { className: "q-txt", children: [
                    _jsx('div', { className: "q-title", children: t ? t[2] : item.id})
                    , _jsx('div', { className: "q-art", children: t ? t[1] || '—' : ''})
                  ]})
                  , _jsx('button', {
                    className: "q-btn",
                    'aria-label': "Выше",
                    disabled: pos === 0,
                    onPointerDown: (e) => e.stopPropagation(),
                    onClick: (e) => {
                      e.stopPropagation();
                      onMove && onMove(item.index, -1);
                    },
 children: "↑"

                  })
                  , _jsx('button', {
                    className: "q-btn",
                    'aria-label': "Ниже",
                    disabled: pos === items.length - 1,
                    onPointerDown: (e) => e.stopPropagation(),
                    onClick: (e) => {
                      e.stopPropagation();
                      onMove && onMove(item.index, 1);
                    },
 children: "↓"

                  })
                  , _jsx('button', {
                    className: "q-btn q-del" ,
                    'aria-label': "Убрать из очереди"  ,
                    onPointerDown: (e) => e.stopPropagation(),
                    onClick: (e) => {
                      e.stopPropagation();
                      onRemove && onRemove(item.index);
                    },
 children: 
                    _jsx(Icon, { name: "close", size: 15,} )
                  })
                ]}, `${item.id}-${item.index}`)
              );
            })
          ]})
        )
      ]})
    })
  );
}

export default function PlayerScreen({
  track,
  from,
  playing,
  loading,
  pos,
  dur,
  queueCount,
  queueItems = [],
  liked,
  disliked,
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
  onLikeLongPress,
  onDislike,
  onCache,
  onArtist,
  onTrackWave,
  onQueueRemove,
  onQueueMove,
  onQueueMoveTo,
  onQueueSelect,
}) {
  const [size, setSize] = useState(() => {
    if (typeof window === 'undefined') return 300;
    return Math.min(320, Math.max(170, window.innerWidth - 64), Math.max(170, Math.round(window.innerHeight * 0.33)));
  });

  useEffect(() => {
    const onResize = () => {
      setSize(
        Math.min(320, Math.max(170, window.innerWidth - 64), Math.max(170, Math.round(window.innerHeight * 0.33))),
      );
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const frameRef = useRef(null);
  const closeTimer = useRef(0);
  const [rect, setRect] = useState(null);
  const [settled, setSettled] = useState(!from);
  const [cover, setCover] = useState({ id: null, src: null });
  const coverSrc = cover.id === track[0] ? cover.src : null;
  const bgImage = coverSrc ? `url(${coverSrc})` : tileFor(track[1] || track[2]);
  const [bgLayers, setBgLayers] = useState({ cur: bgImage, prev: null, n: 0 });
  const [queueOpen, setQueueOpen] = useState(false);
  const [dragX, setDragX] = useState(0);
  const [dragY, setDragY] = useState(0);
  const [dragging, setDragging] = useState(false);
  const dragRef = useRef({ x: 0, y: 0, dx: 0, dy: 0, axis: null });
  const activeRef = useRef(false);

  // Меняем фон кроссфейдом, а не рывком.
  useEffect(() => {
    setBgLayers((old) => (old.cur === bgImage ? old : { cur: bgImage, prev: old.cur, n: old.n + 1 }));
  }, [bgImage]);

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

  const repeatAria =
    repeat === 'one'
      ? 'Повтор одного трека включён'
      : repeat === 'all'
        ? 'Повтор списка включён'
        : 'Повтор выключен';

  const SWIPE_X = 64;
  const SWIPE_Y = 90;

  const pDown = (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    const st = dragRef.current;
    st.x = e.clientX;
    st.y = e.clientY;
    st.dx = 0;
    st.dy = 0;
    st.axis = null;
    activeRef.current = true;
    setDragging(true);
    setDragX(0);
    setDragY(0);
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch (err) {}
  };
  const pMove = (e) => {
    if (!activeRef.current) return;
    const st = dragRef.current;
    const dx = e.clientX - st.x;
    const dy = e.clientY - st.y;
    if (!st.axis) {
      if (Math.max(Math.abs(dx), Math.abs(dy)) < 10) return;
      // Ось выбираем один раз по большему смещению, чтобы не путать свайпы.
      st.axis = Math.abs(dx) > Math.abs(dy) ? 'x' : 'y';
    }
    if (st.axis === 'x') {
      st.dx = dx;
      st.dy = 0;
      setDragX(dx);
      setDragY(0);
    } else {
      st.dx = 0;
      st.dy = Math.max(0, dy);
      setDragY(st.dy);
      setDragX(0);
    }
  };
  const pUp = () => {
    if (!activeRef.current) return;
    activeRef.current = false;
    const st = dragRef.current;
    const { axis, dx, dy } = st;
    st.axis = null;
    st.dx = 0;
    st.dy = 0;
    setDragging(false);
    setDragX(0);
    if (axis === 'x') {
      setDragY(0);
      if (dx <= -SWIPE_X) onNext();
      else if (dx >= SWIPE_X) onPrev();
      return;
    }
    if (axis === 'y') {
      if (dy > SWIPE_Y) requestClose();
      else setDragY(0);
      return;
    }
    setDragY(0);
  };
  const pCancel = () => {
    activeRef.current = false;
    dragRef.current.axis = null;
    dragRef.current.dx = 0;
    dragRef.current.dy = 0;
    setDragging(false);
    setDragX(0);
    setDragY(0);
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

  let fly = { transform: 'none' };
  if (from && rect && !settled) {
    const r = rect;
    const s = Math.max(0.05, from.width / r.width);
    const dx = from.left + from.width / 2 - (r.left + r.width / 2);
    const dy = from.top + from.height / 2 - (r.top + r.height / 2);
    fly = { transform: `translate(${dx}px, ${dy}px) scale(${s})`, transition: 'none' };
  }

  return (
    _jsxs(_Fragment, { children: [
      _jsxs('div', {
        className: "pscreen",
        style: {
          transform: dragY ? `translateY(${dragY}px)` : undefined,
          opacity: dragY ? Math.max(0.35, 1 - dragY / 700) : undefined,
          transition: dragging ? 'none' : 'transform 0.3s ease, opacity 0.3s ease',
        },
 children: [
        bgLayers.prev && (
          _jsx('div', {

            className: "ps-bg ps-bg-old" ,
            style: { backgroundImage: bgLayers.prev },}, `ps-bg-old-${bgLayers.n}`
          )
        )
        , _jsx('div', {

          className: "ps-bg ps-bg-new" ,
          style: { backgroundImage: bgLayers.cur },}, `ps-bg-${bgLayers.n}`
        )

        , _jsxs('div', { className: "ps-inner", children: [
          _jsxs('div', { className: "ps-top", children: [
            _jsx('button', { className: "iconbtn", onClick: requestClose, 'aria-label': "Свернуть", children: 
              _jsx(Icon, { name: "chevdown", size: 20,} )
            })
            , _jsxs('div', { className: "ps-label", children: ["Сейчас играет" , queueCount ? ` · очередь ${queueCount}` : '']})
            , _jsx('button', { className: "ps-more", 'aria-label': "Действия с треком"  , onClick: onMenu, children: 
              _jsx(Icon, { name: "more", size: 20,} )
            })
          ]})

          , _jsx('div', {
            className: "ps-cover",
            style: {
              transform: dragX ? `translateX(${dragX}px)` : undefined,
              opacity: dragX ? Math.max(0.55, 1 - Math.abs(dragX) / 520) : undefined,
              transition: dragging
                ? 'none'
                : 'transform 0.24s cubic-bezier(0.2, 0.8, 0.2, 1), opacity 0.24s ease',
            },
            onPointerDown: pDown,
            onPointerMove: pMove,
            onPointerUp: pUp,
            onPointerCancel: pCancel,
 children: 
            _jsxs('div', { className: "ps-frame", ref: frameRef, style: { width: size, height: size, ...fly }, children: [
              _jsx('div', { className: "ps-cover-anim", children: 
                _jsx(Cover, {
                  track: track,
                  size: size,
                  onReady: (u) => setCover({ id: track[0], src: u || null }),}
                )
              }, track[0])
              , loading && (
                _jsx('svg', { className: "coverarc", viewBox: "0 0 100 100"   , 'aria-hidden': "true", children: 
                  _jsx('circle', { cx: "50", cy: "50", r: "47", pathLength: "100", strokeDasharray: "26 74" ,} )
                })
              )
            ]})
          })

          , _jsx('div', { className: "ps-text", children: 
            _jsxs('div', { className: "ps-info", children: [
              _jsxs('div', { className: "ps-titles", children: [
                _jsx('button', {
                  type: "button",
                  className: "ps-art",
                  onClick: () => onArtist && onArtist(track),
                  disabled: !track[1],
 children: 
                  track[1] || '—'
                })
                , _jsx('div', { className: "ps-title", children: track[2]})
              ]})
              , _jsx(Heart, {
                on: liked,
                big: true,
                onClick: onLike,
                onLongPress: () => onLikeLongPress && onLikeLongPress(track),}
              )
            ]})
          }, `t-${track[0]}`)

          , _jsx(Waveform, { pos: pos, dur: dur, seed: track[0], onSeek: onSeek,} )
          , _jsxs('div', { className: "time", children: [
            _jsx('span', { children: clock(Math.min(pos, dur || pos || 0))})
            , _jsx('span', { children: clock(dur)})
          ]})

          , _jsxs('div', { className: "ps-controls", children: [
            _jsx('button', {
              className: `ps-btn${shuffle ? ' on' : ''}`,
              onClick: onToggleShuffle,
              'aria-label': shuffle ? 'Перемешивание включено' : 'Перемешивание выключено',
              'aria-pressed': shuffle,
 children: 
              _jsx(Icon, { name: "shuffle", size: 20,} )
            })
            , _jsx('button', { className: "ps-btn ps-skip" , onClick: onPrev, 'aria-label': "Предыдущий", children: 
              _jsx(Icon, { name: "prev", size: 26,} )
            })
            , _jsx('button', { className: "ps-main", onClick: onToggle, 'aria-label': playing ? 'Пауза' : 'Играть', children: 
              loading ? '…' : _jsx(Icon, { name: playing ? 'pause' : 'play', size: 28,} )
            })
            , _jsx('button', { className: "ps-btn ps-skip" , onClick: onNext, 'aria-label': "Следующий", children: 
              _jsx(Icon, { name: "next", size: 26,} )
            })
            , _jsxs('button', {
              className: `ps-btn${repeat !== 'off' ? ' on' : ''}`,
              onClick: onCycleRepeat,
              'aria-label': repeatAria,
              'aria-pressed': repeat !== 'off',
 children: [
              _jsx(Icon, { name: "repeat", size: 20,} )
              , repeat === 'one' && _jsx('span', { className: "repeat-one", children: "1"})
            ]})
          ]})

          , _jsxs('div', { className: "ps-extras", children: [
            _jsxs('button', {
              className: "ps-pill ps-wave" ,
              onClick: () => onTrackWave && onTrackWave(track),
              'aria-label': "Моя волна по треку"   ,
 children: [
              _jsx(Icon, { name: "wave", size: 17,} )
              , _jsx('span', { children: "Волна по треку"  })
            ]})
            , _jsxs('button', {
              className: `ps-pill${queueOpen ? ' on' : ''}`,
              onClick: () => setQueueOpen(true),
              'aria-label': "Очередь",
 children: [
              _jsx(Icon, { name: "queue", size: 17,} )
              , _jsxs('span', { children: ["Очередь", queueItems.length ? ` · ${queueItems.length}` : '']})
            ]})
            , _jsx(DislikeButton, { on: disliked, big: true, onClick: onDislike,} )
            , _jsx(CacheButton, { on: cached, busy: cacheBusy, enabled: idbOk, onClick: onCache,} )
          ]})
        ]})
      ]})

      , queueOpen && (
        _jsx(QueueSheet, {
          items: queueItems,
          currentId: track[0],
          onClose: () => setQueueOpen(false),
          onRemove: onQueueRemove,
          onMove: onQueueMove,
          onMoveTo: onQueueMoveTo,
          onSelect: onQueueSelect,}
        )
      )
    ]})
  );
}
