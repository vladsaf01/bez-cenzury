// Константы приложения: база треков, ключи localStorage и лимиты.
import lib from './index.data.js';
import extraLib from './extra.data.js';

export const BASE = [...lib.t, ...extraLib].sort((a, b) =>
  (a[1] || '').toLowerCase().localeCompare((b[1] || '').toLowerCase(), 'ru'),
);

export const LIKE_KEY = 'bez-cenzury.likes.v1';
export const DISLIKE_KEY = 'bez-cenzury.dislikes.v1';
export const HISTORY_KEY = 'bez-cenzury.history.v1';
export const RAND_KEY = 'bez-cenzury.random.v1';
export const EXTRA_KEY = 'bez-cenzury.extra.v1';
export const FOLDERS_KEY = 'bez-cenzury.folders.v2';
export const FOLDERS_V1_KEY = 'bez-cenzury.folders.v1';
export const DEFAULT_FOLDERS = [
  { id: 'builtin-fire', name: 'Огонь', emoji: '🔥', builtin: true, ids: [] },
  { id: 'builtin-road', name: 'В дорогу', emoji: '🚗', builtin: true, ids: [] },
  { id: 'builtin-workout', name: 'Тренировка', emoji: '💪', builtin: true, ids: [] },
];
export const FOLDER_EMOJIS = ['🔥', '🚗', '💪', '💜', '🎧', '🌙', '⚡', '🍀', '🎵', '⭐', '🎉', '😎', '🌊', '🎸', '❤️', '📁'];
export const UPDATE_KEY = 'bez-cenzury.updated.v1';
export const NEWS_KEY = 'bez-cenzury.news.v1';

export const RECENT = 60;
export const LIMIT = 120;
export const KEEP = 4;
export const MAX_NEW_PER_RUN = 12;
export const SYNC_EVERY = 6 * 3600 * 1000;
export const PRESS_MS = 420;

// Треки, скачанные из сети: лежат файлами в media/, в общем списке базы их нет.
export const LOCAL_REPO = -2;

// Куда приложение отправляет заказы, а задача на телефоне их забирает.
export { ORDER_TOPIC } from './topic.js';
export const ORDERS_KEY = 'bez-cenzury.orders.v1';
export const PINS_KEY = 'bez-cenzury.pins.v1';
export const SEARCHES_KEY = 'bez-cenzury.searches.v1';
export const ARTIST_SORT_KEY = 'bez-cenzury.artistsort.v1';

// Стартовый набор закреплённых: дальше список живёт в PINS_KEY и его можно менять.
export const PINNED = [
  'Три дня дождя',
  'MORGENSHTERN',
  'Yanix',
  'Баста',
  'Bumble Beezy',
  'АК-47',
  'August',
  'ICEGERGERT',
  'Пошлая Молли',
  'МУККА',
  'badCurt',
  'Не будите спящих',
  'ROCKET',
  'Xassa',
  'Виталя Джа',
  'madk1d',
];

export const HIDDEN = ['MAYOT', 'Платина'];
