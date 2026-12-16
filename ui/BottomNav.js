import {jsx as _jsx, jsxs as _jsxs} from "react/jsx-runtime";// Нижняя навигация: главная, библиотека и профиль/регистрация.
import Icon from './Icon.js';

export default function BottomNav({ screen, onOpen }) {
  const inLibrary = screen !== 'home' && screen !== 'account';
  const items = [
    { key: 'home', label: 'Главная', icon: 'home', on: screen === 'home', go: 'home' },
    { key: 'library', label: 'Библиотека', icon: 'library', on: inLibrary, go: 'all' },
    { key: 'account', label: 'Профиль', icon: 'user', on: screen === 'account', go: 'account' },
  ];
  return (
    _jsx('nav', { className: "bottomnav", 'aria-label': "Разделы приложения" , children: 
      items.map((it) => (
        _jsxs('button', {

          className: `navtab${it.on ? ' on' : ''}`,
          'aria-label': it.label,
          'aria-current': it.on ? 'page' : undefined,
          onClick: () => onOpen(it.go),
 children: [
          _jsx('span', { className: "navtab-ic", children: 
            _jsx(Icon, { name: it.icon, size: 21,} )
          })
          , _jsx('span', { className: "navtab-t", children: it.label})
        ]}, it.key)
      ))
    })
  );
}
