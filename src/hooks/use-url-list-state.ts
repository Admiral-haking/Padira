'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useCallback, useEffect, useState } from 'react';

type UrlStateOptions<T extends string> = {
  defaultValue: T;
  replace?: boolean;
  validate?: (value: string) => value is T;
};

let pendingSearch = '';

function writeParam(
  pathname: string,
  searchParams: URLSearchParams,
  key: string,
  value: string,
  defaultValue: string,
) {
  const params = new URLSearchParams(searchParams.toString());
  if (!value || value === defaultValue) params.delete(key);
  else params.set(key, value);
  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}

function currentSearchParams(fallback: URLSearchParams) {
  if (pendingSearch) return new URLSearchParams(pendingSearch);
  if (typeof window === 'undefined') return fallback;
  return new URLSearchParams(window.location.search);
}

function rememberPendingSearch(href: string) {
  const query = href.includes('?') ? href.slice(href.indexOf('?')) : '';
  pendingSearch = query;
  window.setTimeout(() => {
    if (pendingSearch === query) pendingSearch = '';
  }, 0);
}

export function useUrlStringState<T extends string>(
  key: string,
  { defaultValue, replace = true, validate }: UrlStateOptions<T>,
) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  const read = useCallback(() => {
    const value = searchParams.get(key) ?? defaultValue;
    return validate && !validate(value) ? defaultValue : (value as T);
  }, [defaultValue, key, searchParams, validate]);

  const [state, setState] = useState<T>(read);

  useEffect(() => {
    setState(read());
  }, [read]);

  const update = useCallback(
    (next: T) => {
      setState(next);
      const href = writeParam(pathname, currentSearchParams(searchParams), key, next, defaultValue);
      rememberPendingSearch(href);
      if (replace) router.replace(href, { scroll: false });
      else router.push(href, { scroll: false });
    },
    [defaultValue, key, pathname, replace, router, searchParams],
  );

  return [state, update] as const;
}

export function useUrlNumberState(
  key: string,
  {
    defaultValue = 1,
    min = 1,
    replace = true,
  }: { defaultValue?: number; min?: number; replace?: boolean } = {},
) {
  const normalize = useCallback(
    (value: string | number | null) => {
      const parsed = Number(value ?? defaultValue);
      return Number.isFinite(parsed) ? Math.max(min, Math.floor(parsed)) : defaultValue;
    },
    [defaultValue, min],
  );

  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const [state, setState] = useState(() => normalize(searchParams.get(key)));

  useEffect(() => {
    setState(normalize(searchParams.get(key)));
  }, [key, normalize, searchParams]);

  const update = useCallback(
    (next: number | ((current: number) => number)) => {
      setState((current) => {
        const resolved = normalize(typeof next === 'function' ? next(current) : next);
        const href = writeParam(
          pathname,
          currentSearchParams(searchParams),
          key,
          String(resolved),
          String(defaultValue),
        );
        rememberPendingSearch(href);
        if (replace) router.replace(href, { scroll: false });
        else router.push(href, { scroll: false });
        return resolved;
      });
    },
    [defaultValue, key, normalize, pathname, replace, router, searchParams],
  );

  return [state, update] as const;
}
