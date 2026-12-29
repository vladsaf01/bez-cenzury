import js from '@eslint/js';
import globals from 'globals';
import reactHooks from 'eslint-plugin-react-hooks';

export default [
  {
    ignores: [
      'node_modules/**',
      '.build/**',
      '.build-previous/**',
      'media/**',
      'media-override/**',
    ],
  },
  js.configs.recommended,
  {
    files: ['**/*.{js,jsx,mjs}'],
    languageOptions: {
      ecmaVersion: 'latest',
      sourceType: 'module',
      parserOptions: { ecmaFeatures: { jsx: true } },
      globals: {
        ...globals.browser,
        ...globals.node,
      },
    },
    plugins: {
      'react-hooks': reactHooks,
    },
    rules: {
      // Ловим только правила хуков: новые compiler-правила react-hooks 7
      // массово ругаются на существующий рабочий код (setState в эффектах,
      // ref в рендере) и не относятся к найденным регрессиям.
      'react-hooks/rules-of-hooks': 'error',
      'react-hooks/exhaustive-deps': 'warn',
      'no-empty': ['error', { allowEmptyCatch: true }],
      'no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_', caughtErrors: 'none' },
      ],
    },
  },
  // Точечные послабления для существующего кода приложения (код не правим):
  // правило остаётся включённым для остальных файлов/случаев.
  {
    files: ['App.jsx', 'App.js'],
    rules: {
      // исторически неиспользуемая переменная limit из usePagination
      'no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_', varsIgnorePattern: '^_|^limit$', caughtErrors: 'none' },
      ],
    },
  },
  {
    files: ['library.js'],
    rules: {
      // неиспользуемый параметр tracks в artistTopTracks (совместимость сигнатуры)
      'no-unused-vars': [
        'error',
        { argsIgnorePattern: '^_|^tracks$', varsIgnorePattern: '^_', caughtErrors: 'none' },
      ],
    },
  },
  {
    files: ['cover.jsx', 'cover.js', 'tools/fetch.mjs'],
    rules: {
      // существующие присваивания перед перезаписью — не трогаем без отдельной задачи
      'no-useless-assignment': 'warn',
    },
  },
  {
    files: ['tools/fetch.mjs'],
    rules: {
      // намеренная чистка эмодзи в названиях
      'no-misleading-character-class': 'off',
    },
  },
  {
    files: ['hooks/playerSource.js'],
    rules: {
      // существующий async-исполнитель Promise в playable
      'no-async-promise-executor': 'warn',
    },
  },
  {
    files: ['meta.js'],
    rules: {
      // намеренный разбор управляющих байтов ID3
      'no-control-regex': 'off',
      // 0xffffffffffffffff в mp4DurationFrom — потенциальный латентный баг, следим предупреждением
      'no-loss-of-precision': 'warn',
    },
  },
];
