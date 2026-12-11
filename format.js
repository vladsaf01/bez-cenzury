// Мелкие функции над строками и числами: названия артистов, время, склонения.

export const norm = (s) => (s || '').toLowerCase().replace(/ё/g, 'е').trim();

export const parts = (s) =>
  (s || '')
    .split(',')
    .map((x) => x.trim())
    .filter(Boolean);

export const isLocal = (t) => !!t && t[4] === -2;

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

function distance(a, b) {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[b.length];
}

// Слово совпадает, если это то же слово, его начало или близкое по опечатке.
const wordHit = (qw, tw) => {
  if (tw === qw) return true;
  if (qw.length >= 3 && tw.startsWith(qw)) return true;
  if (tw.length >= 5 && qw.startsWith(tw)) return true;
  if (qw[0] !== tw[0]) return false;
  // Скелет без гласных ловит разные написания одного имени: flad / fludd, beybi / baby.
  const qs = qw.replace(/[aeiouy]/g, '');
  const ts = tw.replace(/[aeiouy]/g, '');
  const sameStart = qs.length >= 3 && ts.length >= 3 && qs.slice(0, 2) === ts.slice(0, 2);
  if (qs.length >= 2 && (ts === qs || (sameStart && distance(qs, ts) <= 1))) return true;
  if (qw.length < 5) return false;
  const allowed = qw.length >= 8 ? 2 : 1;
  return Math.abs(qw.length - tw.length) <= allowed && distance(qw, tw) <= allowed;
};

// Совпадение по названию или артисту: подстрока, транслит и опечатки в словах.
export function matches(text, query) {
  const q = norm(query);
  if (!q) return true;
  if (norm(text).includes(q)) return true;

  const ql = latin(q);
  const tl = latin(text);
  if (!ql || !tl) return false;
  if (tl.includes(ql)) return true;

  const qw = ql.split(' ').filter(Boolean);
  const tw = tl.split(' ').filter(Boolean);
  if (!qw.length || !tw.length) return false;
  return qw.every((w) => tw.some((x) => wordHit(w, x)));
}
