'use client';

import { RefObject, useEffect, useRef, useState } from 'react';
import { Get } from '@/services/http/client';
import type { SearchSuggestion } from '@/services/search/search-suggestion-types';

const SUGGEST_DEBOUNCE_MS = 180;
const SUGGEST_MIN_CHARS = 2;

// Encapsulates the storefront autocomplete: debounced fetch with an out-of-order
// guard, open/active-index state, and outside-click close. `enabled` is false for
// all admin SearchBox usages so they keep the original plain-input behavior.
export function useSearchSuggestions(
  query: string,
  enabled: boolean,
  containerRef: RefObject<HTMLElement | null>,
) {
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [open, setOpen] = useState(false);
  const [activeIndex, setActiveIndex] = useState(-1);
  // Monotonic request id so a slow early response cannot overwrite newer
  // suggestions (the shared Get() helper has no AbortSignal support).
  const requestSeq = useRef(0);

  useEffect(() => {
    if (!enabled) return;
    const trimmed = query.trim();
    if (trimmed.length < SUGGEST_MIN_CHARS) {
      setSuggestions([]);
      setActiveIndex(-1);
      return;
    }

    let cancelled = false;
    const seq = ++requestSeq.current;
    const timer = setTimeout(async () => {
      try {
        const data = await Get<{ suggestions?: SearchSuggestion[] }>(
          `/api/search/suggest?q=${encodeURIComponent(trimmed)}`,
        );
        if (cancelled || seq !== requestSeq.current) return;
        setSuggestions(Array.isArray(data?.suggestions) ? data.suggestions : []);
        setActiveIndex(-1);
        setOpen(true);
      } catch {
        // Ignore failed requests; the input still works via submit.
      }
    }, SUGGEST_DEBOUNCE_MS);

    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, enabled]);

  useEffect(() => {
    if (!enabled) return;
    function onPointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener('mousedown', onPointerDown);
    return () => document.removeEventListener('mousedown', onPointerDown);
  }, [enabled, containerRef]);

  function moveActive(delta: 1 | -1) {
    setActiveIndex((prev) => {
      if (suggestions.length === 0) return -1;
      if (delta === 1) return (prev + 1) % suggestions.length;
      return prev <= 0 ? suggestions.length - 1 : prev - 1;
    });
  }

  return { suggestions, open, activeIndex, setOpen, setActiveIndex, moveActive };
}
