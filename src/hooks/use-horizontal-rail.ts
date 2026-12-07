'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

/** Browser-independent controls for RTL horizontal product rails. */
export function useHorizontalRail() {
  const railRef = useRef<HTMLDivElement | null>(null);
  const [canGoBack, setCanGoBack] = useState(false);
  const [canGoForward, setCanGoForward] = useState(false);

  const update = useCallback(() => {
    const rail = railRef.current;
    if (!rail || rail.children.length === 0) {
      setCanGoBack(false);
      setCanGoForward(false);
      return;
    }

    const railRect = rail.getBoundingClientRect();
    const firstRect = rail.firstElementChild?.getBoundingClientRect();
    const lastRect = rail.lastElementChild?.getBoundingClientRect();
    const tolerance = 2;

    setCanGoBack(Boolean(firstRect && firstRect.right > railRect.right + tolerance));
    setCanGoForward(Boolean(lastRect && lastRect.left < railRect.left - tolerance));
  }, []);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;

    const handleChange = () => update();
    const frame = requestAnimationFrame(update);
    rail.addEventListener('scroll', handleChange, { passive: true });
    const observer = new ResizeObserver(handleChange);
    observer.observe(rail);

    return () => {
      cancelAnimationFrame(frame);
      rail.removeEventListener('scroll', handleChange);
      observer.disconnect();
    };
  }, [update]);

  const move = useCallback((direction: -1 | 1) => {
    const rail = railRef.current;
    if (!rail) return;

    // Use geometry rather than absolute `scrollLeft`, whose RTL origin differs
    // between engines. Unlike `scrollIntoView`, this never moves the page vertically.
    const children = Array.from(rail.children) as HTMLElement[];
    const railRect = rail.getBoundingClientRect();
    const visibleIndex = children.findIndex((child) => {
      const rect = child.getBoundingClientRect();
      return rect.left >= railRect.left - 2 && rect.right <= railRect.right + 2;
    });
    const start = visibleIndex < 0 ? 0 : visibleIndex;
    const cardWidth = children[0]?.getBoundingClientRect().width ?? rail.clientWidth;
    const step = Math.max(1, Math.floor(rail.clientWidth / Math.max(cardWidth, 1)) - 1);
    const targetIndex = Math.min(children.length - 1, Math.max(0, start + direction * step));
    const target = children[targetIndex];
    if (!target) return;
    const targetRect = target.getBoundingClientRect();
    const rtl = getComputedStyle(rail).direction === 'rtl';
    rail.scrollBy({
      left: rtl ? targetRect.right - railRect.right : targetRect.left - railRect.left,
      behavior: 'smooth',
    });
  }, []);

  return { railRef, canGoBack, canGoForward, move, update };
}
