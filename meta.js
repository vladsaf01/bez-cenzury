// Метаданные трека из самого MP3: в файлах базы есть ID3-теги (название, исполнитель, длина).
// Так новые треки получают нормальные подписи без обращения к API Яндекса — он режет CORS.

const repoName = (n) => `FkCensorData_${String(n).padStart(2, '0')}`;

// Замены: id трека -> ссылка на чистую версию файла (overrides.json).
let OVERRIDES = {};
export async function loadOverrides() {
  try {
    const res = await fetch('./overrides.json', { cache: 'no-store' });
    if (!res.ok) return;
    const map = await res.json();
    if (map && typeof map === 'object') OVERRIDES = map;
  } catch (e) {}
}

export function audioUrl(id, repo, mirror) {
  if (OVERRIDES[id]) return OVERRIDES[id];
  // Некоторые треки лежат в других репозиториях: тогда в поле репозитория готовая ссылка.
  if (typeof repo === 'string' && /^https?:/.test(repo)) return repo;
  const r = repoName(repo);
  return mirror
    ? `https://cdn.jsdelivr.net/gh/fcensor-data/${r}@main/tracks/${id}`
    : `https://raw.githubusercontent.com/fcensor-data/${r}/main/tracks/${id}`;
}

const synchsafe = (b, o) => ((b[o] & 0x7f) << 21) | ((b[o + 1] & 0x7f) << 14) | ((b[o + 2] & 0x7f) << 7) | (b[o + 3] & 0x7f);

function decodeText(bytes, encoding) {
  const trim = (s) => s.replace(/\u0000+$/, '').replace(/^\u0000+/, '');
  const tryDecode = (label) => {
    try {
      return new TextDecoder(label).decode(bytes);
    } catch (e) {
      return null;
    }
  };
  if (encoding === 1) {
    // UTF-16 с BOM
    return trim(tryDecode('utf-16le') || tryDecode('utf-16') || '');
  }
  if (encoding === 2) {
    return trim(tryDecode('utf-16be') || '');
  }
  if (encoding === 3) {
    return trim(tryDecode('utf-8') || '');
  }
  // 0 — «ISO-8859-1», но русские теги на деле обычно в windows-1251
  const win = tryDecode('windows-1251');
  if (win && !win.includes('\uFFFD')) return trim(win);
  return trim(tryDecode('utf-8') || win || '');
}

const MPEG1_L3 = [0, 32, 40, 48, 56, 64, 80, 96, 112, 128, 160, 192, 224, 256, 320];
const MPEG2_L3 = [0, 8, 16, 24, 32, 40, 48, 56, 64, 80, 96, 112, 128, 144, 160];

// Длительность по первому кадру: размер файла делится на битрейт.
function estimateDuration(bytes, from, total) {
  for (let i = from; i < Math.min(bytes.length - 4, from + 8192); i++) {
    if (bytes[i] !== 0xff || (bytes[i + 1] & 0xe0) !== 0xe0) continue;
    const version = (bytes[i + 1] >> 3) & 0x03;
    const layer = (bytes[i + 1] >> 1) & 0x03;
    const index = (bytes[i + 2] >> 4) & 0x0f;
    if (version === 1 || layer !== 1 || index === 0 || index === 15) continue;
    const table = version === 3 ? MPEG1_L3 : MPEG2_L3;
    const kbps = table[index];
    if (!kbps || !total) return 0;
    return Math.round((total * 8) / (kbps * 1000));
  }
  return 0;
}

export function parseId3(bytes) {
  if (!bytes || bytes.length < 10 || bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) return null;
  const major = bytes[3];
  const tagSize = synchsafe(bytes, 6);
  const end = Math.min(bytes.length, 10 + tagSize);
  const out = { title: '', artist: '', album: '', duration: 0 };
  let p = 10;
  while (p + 10 <= end) {
    const id = String.fromCharCode(bytes[p], bytes[p + 1], bytes[p + 2], bytes[p + 3]);
    if (!/^[A-Z0-9]{4}$/.test(id)) break;
    const size = major >= 4 ? synchsafe(bytes, p + 4) : ((bytes[p + 4] << 24) | (bytes[p + 5] << 16) | (bytes[p + 6] << 8) | bytes[p + 7]) >>> 0;
    const body = p + 10;
    if (size <= 0 || body + size > bytes.length) break;
    const enc = bytes[body];
    if (id === 'TIT2') out.title = decodeText(bytes.subarray(body + 1, body + size), enc);
    else if (id === 'TPE1') out.artist = decodeText(bytes.subarray(body + 1, body + size), enc).split('/').join(', ');
    else if (id === 'TALB') out.album = decodeText(bytes.subarray(body + 1, body + size), enc);
    else if (id === 'TLEN') {
      const n = parseInt(decodeText(bytes.subarray(body + 1, body + size), 3), 10);
      if (n > 0) out.duration = Math.round(n / 1000);
    }
    p = body + size;
  }
  out.tagEnd = end;
  return out;
}

// Берём только начало файла: 128 КБ хватает и на тег, и на первый кадр.
export async function readTrackMeta(id, repo, totalHint = 0) {
  const res = await fetch(audioUrl(id, repo, false), { headers: { Range: 'bytes=0-131071' } });
  if (!res.ok && res.status !== 206) throw new Error(`HTTP ${res.status}`);
  const buf = new Uint8Array(await res.arrayBuffer());
  let total = totalHint;
  const range = res.headers.get('content-range') || '';
  const m = range.match(/\/(\d+)\s*$/);
  if (m) total = parseInt(m[1], 10);
  else if (res.status === 200) total = buf.length;
  const tag = parseId3(buf);
  if (!tag) return { title: '', artist: '', duration: total ? estimateDuration(buf, 0, total) : 0 };
  return {
    title: tag.title,
    artist: tag.artist,
    duration: tag.duration || (tag.tagEnd ? estimateDuration(buf, tag.tagEnd, total) : 0),
  };
}

// Встроенная в тег картинка (APIC) — настоящая обложка трека, без обращения к сети.
export function extractCover(bytes) {
  if (!bytes || bytes.length < 10 || bytes[0] !== 0x49 || bytes[1] !== 0x44 || bytes[2] !== 0x33) return null;
  const major = bytes[3];
  const tagSize = synchsafe(bytes, 6);
  const end = Math.min(bytes.length, 10 + tagSize);
  let p = 10;
  while (p + 10 <= end) {
    const id = String.fromCharCode(bytes[p], bytes[p + 1], bytes[p + 2], bytes[p + 3]);
    if (!/^[A-Z0-9]{4}$/.test(id)) break;
    const size = major >= 4
      ? synchsafe(bytes, p + 4)
      : ((bytes[p + 4] << 24) | (bytes[p + 5] << 16) | (bytes[p + 6] << 8) | bytes[p + 7]) >>> 0;
    const body = p + 10;
    if (size <= 0 || body + size > bytes.length) break;
    if (id === 'APIC') {
      const enc = bytes[body];
      let q = body + 1;
      let mime = '';
      while (q < body + size && bytes[q] !== 0) {
        mime += String.fromCharCode(bytes[q]);
        q += 1;
      }
      q += 1; // конец mime
      q += 1; // тип картинки
      if (enc === 1 || enc === 2) {
        while (q + 1 < body + size && !(bytes[q] === 0 && bytes[q + 1] === 0)) q += 2;
        q += 2;
      } else {
        while (q < body + size && bytes[q] !== 0) q += 1;
        q += 1;
      }
      if (q < body + size) {
        const data = bytes.subarray(q, body + size);
        return new Blob([data], { type: mime || 'image/jpeg' });
      }
    }
    p = body + size;
  }
  return null;
}
