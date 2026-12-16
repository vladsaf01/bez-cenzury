import {jsx as _jsx, jsxs as _jsxs, Fragment as _Fragment} from "react/jsx-runtime";// Полный плеер: обложка на атмосферном фоне, звуковая волна-прогресс, управление, лайк/дизлайк/скачивание и очередь.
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
  onDislike,
  onCache,
  onArtist,
  onTrackWave,
  onQueueRemove,
  onQueueMove,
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
              , _jsx(Heart, { on: liked, big: true, onClick: onLike,} )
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
        _jsx('div', { className: "sheet-wrap qsheet" , onClick: () => setQueueOpen(false), children: 
          _jsxs('div', { className: "sheet", onClick: (e) => e.stopPropagation(), children: [
            _jsxs('div', { className: "sheet-head", children: [
              _jsxs('div', { className: "sheet-txt", children: [
                _jsx('div', { className: "sheet-title", children: "Очередь"})
                , _jsx('div', { className: "sheet-art", children: 
                  queueItems.length ? `${queueItems.length}` : 'пусто'
                })
              ]})
              , _jsx('button', { className: "sheet-x", 'aria-label': "Закрыть", onClick: () => setQueueOpen(false), children: 
                _jsx(Icon, { name: "close", size: 16,} )
              })
            ]})
            , queueItems.length === 0 ? (
              _jsx('div', { className: "menu", children: 
                _jsx('p', { className: "hint q-empty" , children: "Очередь пуста" })
              })
            ) : (
              _jsx('div', { className: "menu qlist" , children: 
                queueItems.map((item, pos) => {
                  const t = item.track;
                  return (
                    _jsxs('div', { className: "qrow", children: [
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
                        onClick: () => onQueueMove && onQueueMove(item.index, -1),
 children: "↑"

                      })
                      , _jsx('button', {
                        className: "q-btn",
                        'aria-label': "Ниже",
                        disabled: pos === queueItems.length - 1,
                        onClick: () => onQueueMove && onQueueMove(item.index, 1),
 children: "↓"

                      })
                      , _jsx('button', {
                        className: "q-btn q-del" ,
                        'aria-label': "Убрать из очереди"  ,
                        onClick: () => onQueueRemove && onQueueRemove(item.index),
 children: 
                        _jsx(Icon, { name: "close", size: 15,} )
                      })
                    ]}, `${item.id}-${item.index}`)
                  );
                })
              })
            )
          ]})
        })
      )
    ]})
  );
}
