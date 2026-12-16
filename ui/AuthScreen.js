import {jsxs as _jsxs, jsx as _jsx} from "react/jsx-runtime";// Страница регистрации и входа: интерфейс в стиле приложения, готовый к подключению Supabase Auth.
// Реальная авторизация не подключена — форма честно сообщает об этом и не создаёт фиктивный аккаунт.
import { useState } from 'react';
import Icon from './Icon.js';

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export default function AuthScreen({ onBack }) {
  const [mode, setMode] = useState('signup');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [repeat, setRepeat] = useState('');
  const [error, setError] = useState('');
  const [status, setStatus] = useState('');

  const switchMode = (next) => {
    setMode(next);
    setError('');
    setStatus('');
  };

  const submit = (e) => {
    e.preventDefault();
    setError('');
    setStatus('');
    if (mode === 'signup' && !name.trim()) {
      setError('Укажи имя пользователя.');
      return;
    }
    if (!EMAIL_RE.test(email.trim())) {
      setError('Проверь электронную почту — похоже, в адресе опечатка.');
      return;
    }
    if (password.length < 8) {
      setError('Пароль должен быть не короче 8 символов.');
      return;
    }
    if (mode === 'signup' && password !== repeat) {
      setError('Пароли не совпадают.');
      return;
    }
    // Точка подключения Supabase Auth появится позже; сейчас аккаунт не создаётся.
    setStatus(
      mode === 'signup'
        ? 'Регистрация пока не подключена — аккаунт не создан. Данные остались только на этом экране.'
        : 'Вход пока не подключён — авторизация ещё не настроена.',
    );
  };

  return (
    _jsxs('div', { className: "screen auth-screen" , children: [
      _jsxs('div', { className: "auth-top", children: [
        _jsx('button', { className: "iconbtn", onClick: onBack, 'aria-label': "Назад", children: "‹"

        })
        , _jsx('div', { className: "eyebrow", children: "Без цензуры" })
        , _jsx('span', { className: "auth-top-sp",} )
      ]})

      , _jsxs('div', { className: "auth-hero", children: [
        _jsx('div', { className: "auth-logo", 'aria-hidden': "true", children: 
          _jsx(Icon, { name: "wave", size: 30,} )
        })
        , _jsx('h1', { children: mode === 'signup' ? 'Добро пожаловать' : 'С возвращением'})
        , _jsx('p', { className: "auth-lead", children: 
          mode === 'signup'
            ? 'Создай аккаунт «Без цензуры» — музыка без цензуры на всех твоих устройствах.'
            : 'Войди в свой аккаунт «Без цензуры», чтобы вернуться к любимой музыке.'
        })
      ]})

      , _jsxs('form', { className: "auth-card", onSubmit: submit, noValidate: true, children: [
        mode === 'signup' && (
          _jsxs('label', { className: "field", children: [
            _jsx('span', { children: "Имя пользователя" })
            , _jsx('input', {
              type: "text",
              name: "name",
              autoComplete: "username",
              value: name,
              placeholder: "Как тебя называть"  ,
              onChange: (e) => setName(e.target.value),}
            )
          ]})
        )
        , _jsxs('label', { className: "field", children: [
          _jsx('span', { children: "Электронная почта" })
          , _jsx('input', {
            type: "email",
            name: "email",
            autoComplete: "email",
            inputMode: "email",
            value: email,
            placeholder: "you@example.com",
            onChange: (e) => setEmail(e.target.value),}
          )
        ]})
        , _jsxs('label', { className: "field", children: [
          _jsx('span', { children: "Пароль"})
          , _jsx('input', {
            type: "password",
            name: "password",
            autoComplete: mode === 'signup' ? 'new-password' : 'current-password',
            value: password,
            placeholder: "Не короче 8 символов"   ,
            onChange: (e) => setPassword(e.target.value),}
          )
        ]})
        , mode === 'signup' && (
          _jsxs('label', { className: "field", children: [
            _jsx('span', { children: "Повтор пароля" })
            , _jsx('input', {
              type: "password",
              name: "repeat",
              autoComplete: "new-password",
              value: repeat,
              placeholder: "Ещё раз тот же пароль"    ,
              onChange: (e) => setRepeat(e.target.value),}
            )
          ]})
        )

        , error && (
          _jsx('p', { className: "auth-msg err" , role: "alert", children: 
            error
          })
        )
        , status && (
          _jsx('p', { className: "auth-msg info" , role: "status", children: 
            status
          })
        )

        , _jsx('button', { className: "auth-submit", type: "submit", children: 
          mode === 'signup' ? 'Создать аккаунт' : 'Войти'
        })

        , _jsx('button', {
          type: "button",
          className: "auth-switch",
          onClick: () => switchMode(mode === 'signup' ? 'login' : 'signup'),
 children: 
          mode === 'signup' ? 'Уже есть аккаунт? Войти' : 'Нет аккаунта? Зарегистрироваться'
        })
      ]})

      , _jsx('p', { className: "auth-help", children: "Нужна помощь? Напиши в чат проекта «Без цензуры» — подскажем и поможем."

      })
    ]})
  );
}
