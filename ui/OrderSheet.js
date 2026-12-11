import {jsx as _jsx, jsxs as _jsxs} from "react/jsx-runtime";// Заказ трека из сети: приложение шлёт запрос на ntfy.sh,
// а задача на телефоне забирает его, качает и кладёт в media/.
import { useState } from 'react';
import Icon from './Icon.js';

export default function OrderSheet({ onClose, onOrder }) {
  const [text, setText] = useState('');
  const [sending, setSending] = useState(false);

  const send = async () => {
    const q = text.trim();
    if (!q || sending) return;
    setSending(true);
    const ok = await onOrder(q);
    setSending(false);
    if (ok) onClose();
  };

  return (
    _jsx('div', { className: "sheet-wrap", onClick: onClose, children: 
      _jsxs('div', { className: "sheet", onClick: (e) => e.stopPropagation(), children: [
        _jsxs('div', { className: "sheet-head", children: [
          _jsxs('div', { className: "sheet-txt", children: [
            _jsx('div', { className: "sheet-title", children: "Заказать трек" })
            , _jsx('div', { className: "sheet-art", children: "название или ссылка на YouTube"    })
          ]})
          , _jsx('button', { className: "sheet-x", 'aria-label': "Закрыть", onClick: onClose, children: 
            _jsx(Icon, { name: "close", size: 16,} )
          })
        ]})

        , _jsxs('div', { className: "menu ordercard" , children: [
        _jsxs('div', { className: "orderbox", children: [
          _jsx('input', {
            className: "orderinput",
            value: text,
            placeholder: "Например: Кровосток — Бицепс"   ,
            autoFocus: true,
            onChange: (e) => setText(e.target.value),
            onKeyDown: (e) => {
              if (e.key === 'Enter') send();
            },}
          )
          , _jsx('button', { className: "orderbtn", disabled: !text.trim() || sending, onClick: send, children: 
            sending ? 'Отправляю…' : 'Заказать'
          })
        ]})
        , _jsx('p', { className: "orderhint", children: "Найду и скачаю в течение часа, трек появится здесь. Если в интернете нет безцензурной версии — принесу ту, что есть."


        })
        ]})
      ]})
    })
  );
}
