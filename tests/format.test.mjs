import test from 'node:test';
import assert from 'node:assert/strict';
import {
  norm,
  parts,
  isLocal,
  isNamed,
  isNamedTrack,
  inArtist,
  clock,
  letter,
  idIn,
  plural,
  tracks,
  artists,
  latin,
  fold,
  prepareText,
  compileQuery,
  scoreText,
  matches,
} from '../format.js';

test('isNamed: настоящие подписи проходят, заглушки и мусор — нет', () => {
  // Боевые примеры из истории: пустые теги list_v2, «Трек 46965245», битый ID3 «43055539».
  assert.equal(isNamed('43055539', 'Скриптонит', 'Привычка'), true);
  assert.equal(isNamed('1', 'MORGENSHTERN', 'Cadillac'), true);
  assert.equal(isNamed('1', 'HOFMANNITA', 'Водный (Без Цензуры)'), true);

  assert.equal(isNamed('1', '', 'Название'), false, 'пустой артист');
  assert.equal(isNamed('1', 'Артист', ''), false, 'пустое название');
  assert.equal(isNamed('1', '   ', 'Название'), false, 'пробелы вместо артиста');
  assert.equal(isNamed('46965245', 'Артист', 'Трек 46965245'), false, 'заглушка «Трек <id>»');
  assert.equal(isNamed('123', '', 'Трек 123'), false);
  assert.equal(isNamed('1', '!!!', '???'), false, 'без единой буквы');
  assert.equal(isNamed('1', '12345', '67890'), false, 'только цифры — битый тег');
  assert.equal(isNamed('1', 'Артист', '...'), false);
  assert.equal(isNamed('', 'Артист', 'Название'), false, 'нет id');
  assert.equal(isNamed('1', null, undefined), false);
});

test('isNamedTrack: работает только с массивами-треками', () => {
  assert.equal(isNamedTrack(['1', 'Артист', 'Название', 100, 1]), true);
  assert.equal(isNamedTrack(['1', 'Артист', 'Трек 1', 100, 1]), false);
  assert.equal(isNamedTrack(['1', '', 'Название', 100, 1]), false);
  assert.equal(isNamedTrack(null), false);
  assert.equal(isNamedTrack('строка'), false);
  assert.equal(isNamedTrack([]), false);
});

test('norm: нижний регистр, ё→е, обрезка краёв', () => {
  assert.equal(norm('  Ёлка  '), 'елка');
  assert.equal(norm(undefined), '');
  assert.equal(norm('MORGENSHTERN'), 'morgenshtern');
});

test('parts: исполнители через запятую без пустых', () => {
  assert.deepEqual(parts('Скриптонит, Andy Panda, 104'), ['Скриптонит', 'Andy Panda', '104']);
  assert.deepEqual(parts('  Артист ,  '), ['Артист']);
  assert.deepEqual(parts(''), []);
  assert.deepEqual(parts(null), []);
});

test('inArtist: сольный и совместный трек', () => {
  assert.equal(inArtist(['1', 'Скриптонит', 'Т', 10, 1], 'Скриптонит'), true);
  assert.equal(inArtist(['1', 'Скриптонит, Andy Panda', 'Т', 10, 1], 'Andy Panda'), true);
  assert.equal(inArtist(['1', 'Скриптонит', 'Т', 10, 1], 'Andy'), false, 'подстрока не считается');
  assert.equal(inArtist(['1', 'Скриптонит, Andy Panda', 'Т', 10, 1], 'скриптонит'), false);
});

test('isLocal: только записи media.json (repo = -2)', () => {
  assert.equal(isLocal(['121668528', 'Артист', 'Название', 152, -2, '121668528.m4a']), true);
  assert.equal(isLocal(['121668528', 'Артист', 'Название', 152, 1]), false);
  assert.equal(isLocal(['121668528', 'Артист', 'Название', 152, -1]), false);
  assert.equal(isLocal(null), false);
});

test('clock: секунды в м:сс, устойчивость к мусору', () => {
  assert.equal(clock(0), '0:00');
  assert.equal(clock(9), '0:09');
  assert.equal(clock(60), '1:00');
  assert.equal(clock(152.7), '2:32');
  assert.equal(clock(3661), '61:01');
  assert.equal(clock(NaN), '0:00');
  assert.equal(clock(Infinity), '0:00');
  assert.equal(clock(undefined), '0:00');
  assert.equal(clock(null), '0:00');
});

test('letter: буква для группировки исполнителей, иначе #', () => {
  assert.equal(letter('Скриптонит'), 'С');
  assert.equal(letter('morgenshtern'), 'M');
  assert.equal(letter('ёлка'), 'Ё');
  assert.equal(letter('  Баста'), 'Б');
  assert.equal(letter('3G'), '3');
  assert.equal(letter(''), '#');
  assert.equal(letter(null), '#');
  assert.equal(letter('_underscore'), '#');
});

test('idIn: ссылка на трек или голый номер, но не кусок текста', () => {
  assert.equal(idIn('https://music.yandex.ru/album/1/track/43055539'), '43055539');
  assert.equal(idIn('https://music.yandex.ru/track/46965245'), '46965245');
  assert.equal(idIn('  121668528  '), '121668528');
  assert.equal(idIn('121668528'), '121668528');
  assert.equal(idIn('12166'), null, 'короче 6 цифр — не id');
  assert.equal(idIn('abc 121668528'), null);
  assert.equal(idIn('121668528 abc'), null);
  assert.equal(idIn(''), null);
  assert.equal(idIn('Скриптонит'), null);
});

test('склонения: 1 трек, 2 трека, 5 треков, 11 треков, 21 трек', () => {
  assert.equal(tracks(1), '1 трек');
  assert.equal(tracks(2), '2 трека');
  assert.equal(tracks(5), '5 треков');
  assert.equal(tracks(11), '11 треков');
  assert.equal(tracks(21), '21 трек');
  assert.equal(tracks(22), '22 трека');
  assert.equal(tracks(0), '0 треков');
  assert.equal(artists(1), '1 артист');
  assert.equal(artists(3), '3 артиста');
  assert.equal(artists(12), '12 артистов');
  assert.equal(plural(1, 'one', 'few', 'many'), 'one');
  assert.equal(plural(2, 'one', 'few', 'many'), 'few');
  assert.equal(plural(5, 'one', 'few', 'many'), 'many');
  assert.equal(plural(111, 'one', 'few', 'many'), 'many');
  assert.equal(plural(101, 'one', 'few', 'many'), 'one');
});

test('latin/fold: транслит и латинские двойники', () => {
  assert.equal(latin('Моргенштерн'), 'morgenstern');
  assert.equal(latin('MORGENSHTERN'), 'morgenshtern');
  assert.equal(latin('Ёлка'), 'elka');
  // fold приводит кириллические двойники латинских букв к латинице (а не транслитерирует):
  assert.equal(fold('Скриптонит'), 'ckpипtohиt');
  assert.equal(fold('CKPИПTOHИT'), fold('Скриптонит'), 'латинские двойники и кириллица совпадают');
  assert.equal(fold('Ёлка'), 'eлka');
  assert.equal(fold('моргенштерн'), fold('mopгeншtepн'), 'смешанная раскладка');
  assert.equal(fold(''), '');
});

test('matches: поиск по названию/артисту, транслиту, опечаткам и регистру', () => {
  const t = 'Скриптонит Привычка';
  assert.equal(matches(t, 'скриптонит'), true);
  assert.equal(matches(t, 'СКРИПТОНИТ'), true);
  assert.equal(matches(t, 'привычк'), true);
  assert.equal(matches(t, 'скриптонит привычка'), true);
  assert.equal(matches(t, 'skriptonit'), true, 'транслит');
  assert.equal(matches(t, 'скрептонит'), true, 'опечатка');
  assert.equal(matches(t, 'привычка скриптонит'), true, 'другой порядок слов');
  assert.equal(matches(t, 'баста'), false);
  assert.equal(matches(t, ''), true, 'пустой запрос — без фильтра');
  assert.equal(matches(t, '   '), true);
  assert.equal(matches(t, 'с'), false, 'одна буква — слишком коротко');
  assert.equal(matches(t, 'ск'), true, 'две буквы уже ищутся');
  assert.equal(matches('Баста Сансара', 'сансара'), true);
  assert.equal(matches('MORGENSHTERN Cadillac', 'морген'), true);
  assert.equal(matches('Т', 'т'), false, 'одна буква');
});

test('compileQuery/scoreText: пустой и короткий запрос не ломают поиск', () => {
  assert.equal(compileQuery(''), null);
  assert.equal(compileQuery('  '), null);
  assert.equal(compileQuery('а').short, true);
  assert.equal(scoreText('Скриптонит', ''), 0);
  assert.equal(scoreText('Скриптонит', 'а'), 0);
  assert.equal(scoreText('Скриптонит', 'скриптонит') > 0, true);
  const p = prepareText('Скриптонит');
  assert.equal(p.raw, 'скриптонит');
  assert.ok(p.fw.length > 0);
  assert.ok(p.lw.length > 0);
});
