// Треки, скачанные из сети: приложение читает их список из media.json в своей папке.
import { useCallback, useEffect, useState } from 'react';

export function useLocalMedia() {
  const [items, setItems] = useState([]);

  const refresh = useCallback(async () => {
    try {
      const res = await fetch(`./media.json?t=${Date.now()}`, { cache: 'no-store' });
      if (!res.ok) return;
      const raw = await res.json();
      if (raw && Array.isArray(raw.t)) setItems(raw.t);
    } catch (e) {}
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  return { local: items, refreshLocal: refresh };
}
