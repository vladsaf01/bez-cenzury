// Списки из Яндекса: 137 треков для «Яндекс Музыки» и весь плейлист на 1910 строк.
import seed from './seed.data.js';
import yandex from './yandex.data.js';

// Порядок важен: сначала «Мне нравится», потом «Мой 2026».
export const SEED_IDS = seed.ids.map(String);
export const YANDEX_IDS = new Set(SEED_IDS);
export const YANDEX_ALL = yandex.t;
