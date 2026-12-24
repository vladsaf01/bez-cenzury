// Мелкие функции над строками и числами: названия артистов, время, склонения.

export const norm = (s) => (s || '').toLowerCase().replace(/ё/g, 'е').trim();

export const parts = (s) =>
  (s || '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

export const isLocal = (t) => !!t && t[4] === -2;

// Настоящие подписи трека: не пустые, не заглушка «Трек <id>» и не мусор
// из битых тегов (там ни одной буквы, только странные символы).
const hasLetter = (s) => /[A-Za-zА-Яа-яЁё]/.test(s);
export const isNamed = (id, artist, title) => {
  const a = String(artist || '').trim();
  const t = String(title || '').trim();
  if (!id || !a || !t) return false;
  if (t === `Трек ${id}`) return false;
  return hasLetter(a) && hasLetter(t);
};
export const isNamedTrack = (t) => Array.isArray(t) && isNamed(t[0], t[1], t[2]);

export const inArtist = (t, name) => t[1] === name || parts(t[1]).includes(name);

export const clock = (s) => {
  if (!s || !isFinite(s)) return '0:00';
  const m = Math.floor(s / 60);
  return `${m}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
};

export const letter = (s) => {
  const c = (s || '').trim().charAt(0).toUpperCase();
  return /[А-ЯЁA-Z0-9]/.test(c) ? c : '#';
};

// Понимает и ссылку вида .../track/123456, и просто номер трека.
export const idIn = (s) => {
  const byLink = s.match(/track\/(\d{6,})/);
  if (byLink) return byLink[1];
  const byId = s.match(/^\s*(\d{6,})\s*$/);
  return byId ? byId[1] : null;
};

export const randomInt = (n) => {
  const buf = new Uint32Array(1);
  crypto.getRandomValues(buf);
  return buf[0] % n;
};

export const plural = (n, one, few, many) => {
  const m10 = n % 10;
  const m100 = n % 100;
  if (m10 === 1 && m100 !== 11) return one;
  if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
  return many;
};

export const tracks = (n) => `${n} ${plural(n, 'трек', 'трека', 'треков')}`;
export const artists = (n) => `${n} ${plural(n, 'артист', 'артиста', 'артистов')}`;

const TRANSLIT = {
  а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'z', з: 'z', и: 'i', й: 'i',
  к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u', ф: 'f',
  х: 'h', ц: 'c', ч: 'c', ш: 's', щ: 's', ъ: '', ы: 'y', ь: '', э: 'e', ю: 'u', я: 'a',
};

// Латиница, чтобы «морген» находил MORGENSHTERN.
export const latin = (s) =>
  (s || '')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[а-я]/g, (c) => TRANSLIT[c] || '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();

// Латинские и кириллические буквы-двойники приводятся к одному виду:
// запрос с латинской «a» находит «а» и наоборот.
const LOOK = {
  а: 'a', в: 'b', с: 'c', е: 'e', ё: 'e', н: 'h', к: 'k', м: 'm',
  о: 'o', р: 'p', т: 't', у: 'y', х: 'x', і: 'i', ј: 'j', ѕ: 's',
};

const clean = (s) => (s || '').replace(/[^a-zа-я0-9]+/gi, ' ').trim();

export const fold = (s) =>
  clean(
    (s || '')
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/[а-яіјѕ]/g, (c) => LOOK[c] || c),
  );

// Расстояние Дамерау — Левенштейна: опечатка, пропуск, лишняя буква и
// перестановка соседних букв считаются за одну правку.
function distance(a, b) {
  if (a === b) return 0;
  const n = a.length;
  const m = b.length;
  if (!n) return m;
  if (!m) return n;
  let prev2 = null;
  let prev = Array.from({ length: m + 1 }, (_, j) => j);
  for (let i = 1; i <= n; i++) {
    const cur = new Array(m + 1);
    cur[0] = i;
    const ai = a.charCodeAt(i - 1);
    for (let j = 1; j <= m; j++) {
      const bj = b.charCodeAt(j - 1);
      const cost = ai === bj ? 0 : 1;
      let v = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + cost);
      if (i > 1 && j > 1 && ai === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === bj) {
        const t = prev2[j - 2] + 1;
        if (t < v) v = t;
      }
      cur[j] = v;
    }
    prev2 = prev;
    prev = cur;
  }
  return prev[m];
}

const tokenize = (s) => (s || '').split(' ').filter(Boolean);

// Готовим строку к поиску один раз: обычный вид (без регистра и ё), вид с
// буквами-двойниками и латинская транслитерация.
export function prepareText(text) {
  const raw = norm(text);
  const folded = fold(text);
  const lat = latin(text);
  return {
    raw,
    fold: folded,
    lat,
    fw: tokenize(folded),
    lw: tokenize(lat),
  };
}

// Запрос короче двух букв не ищет: иначе одна буква выдаёт полбазы.
export function compileQuery(query) {
  const raw = norm(query);
  const alnum = raw.replace(/[^a-zа-я0-9]+/g, '');
  if (!alnum) return null;
  const folded = fold(query);
  const lat = latin(query);
  return {
    raw,
    fold: folded,
    lat,
    fw: tokenize(folded),
    lw: tokenize(lat),
    short: alnum.length < 2,
  };
}

// Вес совпадения слова запроса со словом текста. 0 — не совпало.
function wordScore(qw, tw) {
  if (tw === qw) return 40;
  if (qw.length >= 2 && tw.startsWith(qw)) return qw.length >= 4 ? 34 : 30;
  if (tw.length >= 4 && qw.startsWith(tw)) return 18;
  if (qw.length >= 4 && tw.includes(qw)) return 22;

  // Скелет без гласных ловит разные написания одного имени: flad / fludd, beybi / baby.
  const qs = qw.replace(/[aeiouy]/g, '');
  const ts = tw.replace(/[aeiouy]/g, '');
  if (qs.length >= 3 && ts === qs) return 25;
  if (qs.length >= 3 && ts.length >= 3 && qs.slice(0, 2) === ts.slice(0, 2) && distance(qs, ts) <= 1) {
    return 20;
  }

  const allowed = qw.length >= 8 ? 2 : qw.length >= 4 ? 1 : 0;
  if (!allowed) return 0;
  if (Math.abs(qw.length - tw.length) <= allowed) {
    const d = distance(qw, tw);
    if (d <= allowed) return d === 1 ? 18 : 12;
  }
  // Опечатка в начале более длинного слова (запрос — его часть).
  if (qw.length >= 4 && tw.length > qw.length) {
    const d = distance(qw, tw.slice(0, qw.length));
    if (d <= allowed) return d === 1 ? 14 : 9;
  }
  return 0;
}

function tokenScore(queryWords, textWords) {
  let total = 0;
  for (const qw of queryWords) {
    let best = 0;
    for (const tw of textWords) {
      const s = wordScore(qw, tw);
      if (s > best) {
        best = s;
        if (best >= 40) break;
      }
    }
    if (!best) return 0;
    total += best;
  }
  return total;
}

// Оценка подготовленной строки по собранному запросу.
export function scorePrepared(p, q) {
  if (!p || !q || q.short) return 0;
  if (q.raw && p.raw.includes(q.raw)) {
    return 140 + (p.raw.startsWith(q.raw) ? 20 : 0);
  }
  let best = 0;
  if (q.fold && p.fold.includes(q.fold)) {
    best = Math.max(best, 110 + (p.fold.startsWith(q.fold) ? 15 : 0));
  }
  if (q.lat && p.lat.includes(q.lat)) {
    best = Math.max(best, 90 + (p.lat.startsWith(q.lat) ? 15 : 0));
  }
  if (q.fw.length) best = Math.max(best, tokenScore(q.fw, p.fw));
  if (q.lw.length) best = Math.max(best, tokenScore(q.lw, p.lw));
  return best;
}

export function scoreText(text, query) {
  const q = compileQuery(query);
  if (!q || q.short) return 0;
  return scorePrepared(prepareText(text), q);
}

// Совпадение по названию или артисту: подстрока, транслит, буквы-двойники и опечатки.
export function matches(text, query) {
  if (!query || !String(query).trim()) return true;
  const q = compileQuery(query);
  if (!q || q.short) return false;
  return scorePrepared(prepareText(text), q) > 0;
}
