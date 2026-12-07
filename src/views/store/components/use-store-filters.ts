'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useCallback, useMemo } from 'react';

import type { StoreViewSearchParams } from '..';
import type { StoreFilterAttribute } from '../data';
import {
  ON_SALE_PARAM,
  PRICE_MAX_PARAM,
  PRICE_MIN_PARAM,
  parseOnSale,
  parsePriceRange,
} from './search-params';

export type ParsedAttributeFilters = Record<string, string[]>;

/** Reads the `attr.<key>=value` params the listing query uses. */
export function parseAttributeFilters(searchParams: StoreViewSearchParams): ParsedAttributeFilters {
  const attributes: ParsedAttributeFilters = {};
  Object.entries(searchParams).forEach(([key, value]) => {
    if (!key.startsWith('attr.')) {
      return;
    }
    const attrKey = key.slice(5);
    const list = Array.isArray(value) ? value : value ? [value] : [];
    const normalized = list.map((item) => `${item}`.trim()).filter((item) => item.length > 0);
    if (normalized.length > 0) {
      attributes[attrKey] = normalized;
    }
  });
  return attributes;
}

export function countAppliedAttributes(filters: ParsedAttributeFilters): number {
  return Object.values(filters).reduce((total, values) => total + values.length, 0);
}

/** Drops filters for attributes this category does not offer, and de-dupes values. */
export function normalizeAttributes(
  attributes: ParsedAttributeFilters,
  allowed: StoreFilterAttribute[],
): ParsedAttributeFilters {
  const allowedKeys = new Set(allowed.map((attr) => attr.key));
  const next: ParsedAttributeFilters = {};
  Object.entries(attributes).forEach(([key, values]) => {
    if (allowedKeys.has(key) && values.length > 0) {
      next[key] = Array.from(new Set(values));
    }
  });
  return next;
}

/** Adds or removes one value from an attribute, dropping the key when it empties. */
export function toggleAttributeValue(
  current: ParsedAttributeFilters,
  key: string,
  value: string,
): ParsedAttributeFilters {
  const values = new Set(current[key] ?? []);
  if (values.has(value)) {
    values.delete(value);
  } else {
    values.add(value);
  }
  if (values.size === 0) {
    const next = { ...current };
    delete next[key];
    return next;
  }
  return { ...current, [key]: Array.from(values) };
}

/**
 * Shared filter state for the store listing.
 *
 * Both the desktop sidebar and the mobile drawer route through this so the query
 * shape stays in one place — the sidebar applies each toggle immediately, the
 * drawer stages changes behind an "اعمال فیلتر" button, but both build the URL
 * identically.
 */
export function useStoreFilters({
  attributes,
  searchParams,
}: {
  attributes: StoreFilterAttribute[];
  searchParams: StoreViewSearchParams;
}) {
  const router = useRouter();
  const pathname = usePathname();

  const applied = useMemo(() => parseAttributeFilters(searchParams), [searchParams]);
  const appliedCount = countAppliedAttributes(applied);

  const applyAll = useCallback(
    (next: ParsedAttributeFilters, scalarUpdates: Record<string, string | undefined> = {}) => {
      // Start from the live query so unrelated params (q, sort) survive; only the
      // `attr.*` set is rewritten. `page` is dropped because a narrower filter
      // almost always makes the current page number meaningless.
      const params = new URLSearchParams(window.location.search);
      Array.from(params.keys())
        .filter((key) => key.startsWith('attr.'))
        .forEach((key) => params.delete(key));
      params.delete('page');

      Object.entries(next).forEach(([key, values]) => {
        values.forEach((value) => params.append(`attr.${key}`, value));
      });
      Object.entries(scalarUpdates).forEach(([key, value]) => {
        if (value === undefined || value === '') params.delete(key);
        else params.set(key, value);
      });

      const queryString = params.toString();
      router.push(queryString ? `${pathname}?${queryString}` : pathname || '/');
    },
    [pathname, router],
  );

  const pushFilters = useCallback((next: ParsedAttributeFilters) => applyAll(next), [applyAll]);

  const toggleAndApply = useCallback(
    (key: string, value: string) => {
      pushFilters(toggleAttributeValue(normalizeAttributes(applied, attributes), key, value));
    },
    [applied, attributes, pushFilters],
  );

  /**
   * Writes the non-attribute filters (price bounds, sale-only). Kept separate
   * from `pushFilters` because that one rewrites the whole `attr.*` set, while
   * these are individual scalar params that must survive each other's edits.
   */
  const setScalarParams = useCallback(
    (updates: Record<string, string | undefined>) => {
      const params = new URLSearchParams(window.location.search);
      Object.entries(updates).forEach(([key, value]) => {
        if (value === undefined || value === '') params.delete(key);
        else params.set(key, value);
      });
      params.delete('page');
      const queryString = params.toString();
      router.push(queryString ? `${pathname}?${queryString}` : pathname || '/');
    },
    [pathname, router],
  );

  const priceRange = parsePriceRange(searchParams);
  const onSale = parseOnSale(searchParams);

  // Drives the "حذف همه" affordance and the applied-chip row, so it has to count
  // every kind of filter — not just the attribute checkboxes.
  const totalAppliedCount =
    appliedCount +
    (priceRange.min !== undefined ? 1 : 0) +
    (priceRange.max !== undefined ? 1 : 0) +
    (onSale ? 1 : 0);

  const clearAll = useCallback(() => {
    const params = new URLSearchParams(window.location.search);
    Array.from(params.keys())
      .filter((key) => key.startsWith('attr.'))
      .forEach((key) => params.delete(key));
    [PRICE_MIN_PARAM, PRICE_MAX_PARAM, ON_SALE_PARAM, 'page'].forEach((key) => params.delete(key));
    const queryString = params.toString();
    router.push(queryString ? `${pathname}?${queryString}` : pathname || '/');
  }, [pathname, router]);

  return {
    applied,
    appliedCount,
    totalAppliedCount,
    priceRange,
    onSale,
    pushFilters,
    applyAll,
    toggleAndApply,
    setScalarParams,
    clearAll,
  };
}
