'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

// Minimal request cache hook:
// useRequestCache(key, fetcher, options) returning { data, error, isLoading, isValidating, mutate }
// and a global key-based `mutate`. Backed by the project's axios HTTP layer
// (via the caller-supplied fetcher). Supports the options actually used here:
// refreshInterval, revalidateOnFocus, keepPreviousData, dedupingInterval, fallbackData.

export type RequestCacheKey = string | any[] | null | undefined | false;

export interface RequestCacheOptions<T = any> {
  refreshInterval?: number;
  revalidateOnFocus?: boolean;
  revalidateOnMount?: boolean;
  revalidateIfStale?: boolean;
  revalidateOnReconnect?: boolean;
  keepPreviousData?: boolean;
  dedupingInterval?: number;
  fallbackData?: T;
}

// Serialize a key (string or array) into the stable string used for the cache.
function serializeKey(key: RequestCacheKey): string | null {
  if (!key) return null;
  return Array.isArray(key) ? JSON.stringify(key) : String(key);
}

export interface RequestCacheResponse<T = any> {
  data: T | undefined;
  error: any;
  isLoading: boolean;
  isValidating: boolean;
  mutate: (
    data?: T | Promise<T> | ((current: T | undefined) => T),
    revalidate?: boolean,
  ) => Promise<T | undefined>;
}

type Fetcher<T> = (key: string) => Promise<T>;

interface CacheEntry {
  data?: any;
  error?: any;
  fetchedAt?: number;
  inflight?: Promise<any>;
  fetcher?: Fetcher<any>;
}

const cache = new Map<string, CacheEntry>();
const subscribers = new Map<string, Set<() => void>>();

function notify(key: string) {
  subscribers.get(key)?.forEach((cb) => cb());
}

function subscribe(key: string, cb: () => void) {
  let set = subscribers.get(key);
  if (!set) {
    set = new Set();
    subscribers.set(key, set);
  }
  set.add(cb);
  return () => {
    set!.delete(cb);
    if (set!.size === 0) subscribers.delete(key);
  };
}

async function revalidate<T>(
  key: string,
  fetcher?: Fetcher<T>,
  dedupingInterval = 2000,
): Promise<T | undefined> {
  const entry = cache.get(key) || {};
  const fn = fetcher || entry.fetcher;
  if (!fn) return entry.data;

  // Dedupe concurrent/rapid requests for the same key.
  if (entry.inflight) return entry.inflight;
  if (
    entry.fetchedAt &&
    Date.now() - entry.fetchedAt < dedupingInterval &&
    entry.data !== undefined
  ) {
    return entry.data;
  }

  const p = (async () => {
    try {
      const data = await fn(key);
      cache.set(key, {
        ...cache.get(key),
        data,
        error: undefined,
        fetchedAt: Date.now(),
        inflight: undefined,
        fetcher: fn,
      });
      notify(key);
      return data;
    } catch (error) {
      cache.set(key, {
        ...cache.get(key),
        error,
        fetchedAt: Date.now(),
        inflight: undefined,
        fetcher: fn,
      });
      notify(key);
      throw error;
    }
  })();

  cache.set(key, { ...cache.get(key), inflight: p, fetcher: fn });
  return p;
}

// Global mutate: mutate(key) to revalidate, or mutate(key, data, revalidate?) to set.
export async function mutate<T = any>(
  key: RequestCacheKey,
  data?: T | Promise<T> | ((current: T | undefined) => T),
  shouldRevalidate = true,
): Promise<T | undefined> {
  const k = serializeKey(key);
  if (!k) return undefined;
  const entry = cache.get(k) || {};

  if (data !== undefined) {
    const resolved =
      typeof data === 'function' ? (data as (current: T | undefined) => T)(entry.data) : await data;
    cache.set(k, { ...entry, data: resolved, error: undefined, fetchedAt: Date.now() });
    notify(k);
    if (!shouldRevalidate) return resolved;
  }

  return revalidate<T>(k, entry.fetcher);
}

export default function useRequestCache<T = any>(
  key: RequestCacheKey,
  fetcher?: Fetcher<T>,
  options: RequestCacheOptions<T> = {},
): RequestCacheResponse<T> {
  const {
    refreshInterval,
    revalidateOnFocus = false,
    keepPreviousData = false,
    dedupingInterval = 2000,
    fallbackData,
  } = options;

  const strKey = serializeKey(key);
  const [, forceRender] = useState(0);
  const rerender = useCallback(() => forceRender((n) => n + 1), []);
  const prevDataRef = useRef<T | undefined>(undefined);

  // Wrap the fetcher so it receives the ORIGINAL key (string or array), while
  // the cache is keyed by the serialized string.
  const wrappedFetcher = fetcher ? () => fetcher(key as any) : undefined;
  const fetcherRef = useRef(wrappedFetcher);
  fetcherRef.current = wrappedFetcher;

  // Register fetcher on the cache entry so global mutate() can revalidate.
  if (strKey && wrappedFetcher) {
    const entry = cache.get(strKey) || {};
    cache.set(strKey, { ...entry, fetcher: wrappedFetcher });
  }

  useEffect(() => {
    if (!strKey) return;
    const unsub = subscribe(strKey, rerender);
    revalidate<T>(strKey, fetcherRef.current, dedupingInterval).catch(() => {});
    return unsub;
  }, [strKey]);

  // Polling
  useEffect(() => {
    if (!strKey || !refreshInterval) return;
    const id = setInterval(() => {
      revalidate<T>(strKey, fetcherRef.current, 0).catch(() => {});
    }, refreshInterval);
    return () => clearInterval(id);
  }, [strKey, refreshInterval]);

  // Revalidate on window focus
  useEffect(() => {
    if (!strKey || !revalidateOnFocus) return;
    const onFocus = () =>
      revalidate<T>(strKey, fetcherRef.current, dedupingInterval).catch(() => {});
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [strKey, revalidateOnFocus]);

  const entry = strKey ? cache.get(strKey) : undefined;
  let data = entry?.data ?? fallbackData;
  const error = entry?.error;

  if (keepPreviousData) {
    if (data !== undefined) prevDataRef.current = data;
    else if (prevDataRef.current !== undefined) data = prevDataRef.current;
  }

  const isLoading = !!strKey && data === undefined && error === undefined;
  const isValidating = !!entry?.inflight;

  const boundMutate = useCallback<RequestCacheResponse<T>['mutate']>(
    (d, r) => mutate<T>(strKey, d as any, r),
    [strKey],
  );

  return { data, error, isLoading, isValidating, mutate: boundMutate };
}
