// Запрос JSON к внешним API. В Fish Pocket идём через fishpocket.net.fetch:
// он не подчиняется CORS и не требует загрузки внешних <script> (JSONP),
// которую WebView блокирует. Вне приложения — обычный fetch.
export async function fetchJson(url, timeoutMs = 4000) {
  const fishpocket = typeof window !== 'undefined' ? window.fishpocket : null;
  const netFetch =
    fishpocket && fishpocket.net && typeof fishpocket.net.fetch === 'function'
      ? fishpocket.net.fetch.bind(fishpocket.net)
      : null;
  const doFetch = netFetch || (typeof fetch === 'function' ? fetch.bind(window) : null);
  if (!doFetch) return null;

  const controller = typeof AbortController === 'function' ? new AbortController() : null;
  let timer = null;
  const timeout = new Promise((resolve) => {
    timer = setTimeout(() => {
      try {
        if (controller) controller.abort();
      } catch (e) {}
      resolve(null);
    }, timeoutMs);
  });
  const request = (async () => {
    try {
      const res = await doFetch(url, controller ? { signal: controller.signal } : undefined);
      if (!res || !res.ok) return null;
      const data = await res.json();
      return data && typeof data === 'object' ? data : null;
    } catch (e) {
      return null;
    }
  })();
  try {
    return await Promise.race([request, timeout]);
  } finally {
    if (timer) clearTimeout(timer);
  }
}
