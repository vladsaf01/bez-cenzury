import {jsx as _jsx, jsxs as _jsxs} from "react/jsx-runtime";// Создание и изменение своей папки: название и эмодзи.
import { useState } from 'react';
import { FOLDER_EMOJIS } from '../constants.js';
import Icon from './Icon.js';

export default function FolderEditSheet({
  title = 'Новая папка',
  submitLabel = 'Создать',
  initialName = '',
  initialEmoji = '🔥',
  onClose,
  onSubmit,
}) {
  const [name, setName] = useState(initialName);
  const [emoji, setEmoji] = useState(initialEmoji || '📁');
  const canSave = !!name.trim();

  const submit = () => {
    if (!canSave) return;
    onSubmit(name.trim(), emoji);
  };

  return (
    _jsx('div', { className: "sheet-wrap folder-edit-wrap" , onClick: onClose, children: 
      _jsxs('div', { className: "sheet folder-edit" , onClick: (e) => e.stopPropagation(), children: [
        _jsxs('div', { className: "sheet-head", children: [
          _jsxs('div', { className: "sheet-txt", children: [
            _jsx('div', { className: "sheet-title", children: title})
            , _jsx('div', { className: "sheet-art", children: "Эмодзи и название папки"   })
          ]})
          , _jsx('button', { className: "sheet-x", 'aria-label': "Закрыть", onClick: onClose, children: 
            _jsx(Icon, { name: "close", size: 16,} )
          })
        ]})

        , _jsxs('div', { className: "folder-edit-form", children: [
          _jsx('div', { className: "folder-edit-preview", 'aria-hidden': "true", children: 
            emoji
          })
          , _jsx('input', {
            className: "folder-edit-input",
            type: "text",
            value: name,
            placeholder: "Название папки" ,
            maxLength: 40,
            onChange: (e) => setName(e.target.value),
            onKeyDown: (e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                submit();
              }
            },}
          )
        ]})

        , _jsx('div', { className: "folder-emoji-grid", role: "listbox", 'aria-label': "Эмодзи папки" , children: 
          FOLDER_EMOJIS.map((e) => (
            _jsx('button', {

              type: "button",
              className: `folder-emoji-btn${emoji === e ? ' on' : ''}`,
              'aria-label': `Эмодзи ${e}`,
              'aria-selected': emoji === e,
              onClick: () => setEmoji(e),
 children: 
              e
            }, e)
          ))
        })

        , _jsxs('div', { className: "folder-edit-actions", children: [
          _jsx('button', { className: "folder-btn", type: "button", onClick: onClose, children: "Отмена"

          })
          , _jsx('button', { className: "folder-btn primary" , type: "button", disabled: !canSave, onClick: submit, children: 
            submitLabel
          })
        ]})
      ]})
    })
  );
}
