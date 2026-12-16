import {jsx as _jsx} from "react/jsx-runtime";// Горизонтальные категории-фильтры: стиль референса, все пункты ведут в реальные разделы.
export default function Chips({ items, glass = false }) {
  return (
    _jsx('div', { className: `chips${glass ? ' glass' : ''}`, role: "tablist", 'aria-label': "Категории", children: 
      items.map((it) => (
        _jsx('button', {

          className: `chip${it.active ? ' on' : ''}`,
          role: "tab",
          'aria-selected': !!it.active,
          onClick: it.onClick,
 children: 
          it.label
        }, it.key)
      ))
    })
  );
}
