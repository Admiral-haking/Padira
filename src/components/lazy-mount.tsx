'use client';

import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

type Breakpoint = 'xs' | 'sm' | 'md' | 'lg' | 'xl';
type ResponsiveMinHeight = Partial<Record<Breakpoint, number>>;
type MinHeightStyle = CSSProperties & Record<string, string>;

const BREAKPOINTS: Breakpoint[] = ['xs', 'sm', 'md', 'lg', 'xl'];
const MIN_HEIGHT_CLASSES =
  'min-h-[var(--lazy-height-xs)] [@media(min-width:600px)]:min-h-[var(--lazy-height-sm)] [@media(min-width:900px)]:min-h-[var(--lazy-height-md)] [@media(min-width:1200px)]:min-h-[var(--lazy-height-lg)] [@media(min-width:1536px)]:min-h-[var(--lazy-height-xl)]';

function getMinHeightStyle(
  minHeight: number | ResponsiveMinHeight,
  empty: boolean,
): MinHeightStyle {
  const values: Record<Breakpoint, number> =
    typeof minHeight === 'number'
      ? {
          xs: minHeight,
          sm: minHeight,
          md: minHeight,
          lg: minHeight,
          xl: minHeight,
        }
      : {
          xs: minHeight.xs ?? 0,
          sm: minHeight.sm ?? minHeight.xs ?? 0,
          md: minHeight.md ?? minHeight.sm ?? minHeight.xs ?? 0,
          lg: minHeight.lg ?? minHeight.md ?? minHeight.sm ?? minHeight.xs ?? 0,
          xl: minHeight.xl ?? minHeight.lg ?? minHeight.md ?? minHeight.sm ?? minHeight.xs ?? 0,
        };

  return Object.fromEntries(
    BREAKPOINTS.map((breakpoint) => [
      '--lazy-height-' + breakpoint,
      String(empty ? 0 : values[breakpoint]) + 'px',
    ]),
  ) as MinHeightStyle;
}

/**
 * Defers mounting (and therefore hydration) of its children until they scroll near
 * the viewport. The server still renders the children into the RSC payload, but
 * keeping them out of the initial DOM tree means their JavaScript doesn't run on
 * load — cutting Total Blocking Time so the above-the-fold LCP can paint sooner.
 *
 * A reserved minHeight avoids layout shift.
 */
export default function LazyMount({
  children,
  minHeight,
  rootMargin = '400px',
}: {
  children: ReactNode;
  minHeight: number | ResponsiveMinHeight;
  rootMargin?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [show, setShow] = useState(false);
  const [empty, setEmpty] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    if (typeof IntersectionObserver === 'undefined') {
      setShow(true);
      return;
    }
    const observer = new IntersectionObserver(
      (entries) => {
        if (entries.some((entry) => entry.isIntersecting)) {
          setShow(true);
          observer.disconnect();
        }
      },
      { rootMargin },
    );
    observer.observe(el);
    return () => observer.disconnect();
  }, [rootMargin]);

  // Empty sections should release their reserved space after Suspense settles.
  useEffect(() => {
    if (!show) return;
    const el = ref.current;
    if (!el || typeof MutationObserver === 'undefined') return;
    const sync = () => setEmpty(el.childElementCount === 0);
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(el, { childList: true });
    return () => observer.disconnect();
  }, [show]);

  const heightStyle = getMinHeightStyle(minHeight, empty);

  return (
    <div
      ref={ref}
      aria-busy={!show}
      className={'min-w-0 transition-[min-height] duration-200 ' + MIN_HEIGHT_CLASSES}
      style={heightStyle}
    >
      {show ? (
        children
      ) : (
        <div
          role="status"
          aria-label="در حال بارگذاری بخش"
          className={
            'box-border flex h-full flex-col gap-5 rounded-xl border bg-card p-6 ' +
            MIN_HEIGHT_CLASSES
          }
          style={heightStyle}
        >
          <span aria-hidden="true" className="h-7 w-[22%] animate-pulse rounded bg-muted" />
          <span aria-hidden="true" className="min-h-24 flex-1 animate-pulse rounded-xl bg-muted" />
        </div>
      )}
    </div>
  );
}
