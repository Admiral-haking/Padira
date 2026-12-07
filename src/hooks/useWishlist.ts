'use client';

import { useAuth } from '@/auth';
import { WISHLIST_KEY } from '@/components/product/card.shared';
import { axiosRequest, safeJson } from '@/utils/axios-request';
import { useCallback, useEffect, useMemo, useState } from 'react';

function readLocalWishlist(): string[] {
  if (typeof window === 'undefined') return [];
  try {
    const raw = window.localStorage.getItem(WISHLIST_KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (value): value is string => typeof value === 'string' && value.trim().length > 0,
    );
  } catch {
    return [];
  }
}

function writeLocalWishlist(ids: string[]) {
  if (typeof window === 'undefined') return;
  window.localStorage.setItem(WISHLIST_KEY, JSON.stringify(ids));
  window.dispatchEvent(new Event('wishlist:changed'));
}

export function useWishlist() {
  const { user, status } = useAuth();
  const [ids, setIds] = useState<string[]>([]);

  useEffect(() => {
    setIds(readLocalWishlist());
    const sync = () => setIds(readLocalWishlist());
    window.addEventListener('wishlist:changed', sync);
    window.addEventListener('storage', sync);
    return () => {
      window.removeEventListener('wishlist:changed', sync);
      window.removeEventListener('storage', sync);
    };
  }, []);

  useEffect(() => {
    if (status !== 'authenticated' || !user?._id) {
      return;
    }
    const localIds = readLocalWishlist();
    const remoteIds = Array.isArray(user.wishlistProductIds) ? user.wishlistProductIds : [];
    const merged = Array.from(new Set([...remoteIds, ...localIds]));

    writeLocalWishlist(merged);
    setIds(merged);

    void axiosRequest('/api/me/wishlist', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'include',
      body: JSON.stringify({ wishlistProductIds: merged }),
    }).catch(() => undefined);
  }, [status, user?._id, user?.wishlistProductIds]);

  const toggle = useCallback(
    async (productId: string) => {
      const localIds = readLocalWishlist();
      const next = localIds.includes(productId)
        ? localIds.filter((id) => id !== productId)
        : [...localIds, productId];
      writeLocalWishlist(next);
      setIds(next);

      if (status === 'authenticated' && user?._id) {
        const response = await axiosRequest('/api/me/wishlist', {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          credentials: 'include',
          body: JSON.stringify({ wishlistProductIds: next }),
        });
        const data = await safeJson<{ wishlistProductIds?: string[] }>(response);
        if (Array.isArray(data.wishlistProductIds)) {
          writeLocalWishlist(data.wishlistProductIds);
          setIds(data.wishlistProductIds);
        }
      }
    },
    [status, user?._id],
  );

  return useMemo(
    () => ({
      ids,
      idSet: new Set(ids),
      toggle,
      count: ids.length,
    }),
    [ids, toggle],
  );
}
