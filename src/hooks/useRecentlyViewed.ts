'use client';

import { useCallback, useEffect, useState } from 'react';

export const RECENTLY_VIEWED_KEY = 'recently-viewed-products';

/** Keep the list short: it is a memory aid, not a second catalogue. */
export const RECENTLY_VIEWED_LIMIT = 12;

const CHANGED_EVENT = 'recently-viewed:changed';

function read(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const parsed = JSON.parse(window.localStorage.getItem(RECENTLY_VIEWED_KEY) ?? '[]');
    if (!Array.isArray(parsed)) return [];
    return parsed.filter((value): value is string => typeof value === 'string' && value.length > 0);
  } catch {
    // Corrupt or non-JSON value (another tab, an extension, a manual edit) must
    // not take the page down over a nice-to-have row.
    return [];
  }
}

function write(ids: string[]) {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(RECENTLY_VIEWED_KEY, JSON.stringify(ids));
    window.dispatchEvent(new Event(CHANGED_EVENT));
  } catch {
    // Quota exceeded or storage disabled (private mode) — silently skip.
  }
}

/**
 * Tracks the product ids this browser has viewed, most recent first.
 *
 * Only ids are stored. Card data (price, stock, image) is fetched fresh from
 * `/api/store/products/by-ids` when the row renders — a price cached in
 * localStorage weeks ago would be displayed as if it were current.
 */
export function useRecentlyViewed() {
  const [ids, setIds] = useState<string[]>([]);

  useEffect(() => {
    setIds(read());
    const sync = () => setIds(read());
    window.addEventListener(CHANGED_EVENT, sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener(CHANGED_EVENT, sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  /** Moves `id` to the front, de-duplicating and trimming to the limit. */
  const record = useCallback((id: string) => {
    if (!id) return;
    const next = [id, ...read().filter((item) => item !== id)].slice(0, RECENTLY_VIEWED_LIMIT);
    write(next);
    setIds(next);
  }, []);

  return { ids, record };
}
