'use client';

import { Box, Skeleton, Stack } from '@mui/material';
import { useEffect, useRef, useState, type ReactNode } from 'react';

/**
 * Defers mounting (and therefore hydration) of its children until they scroll near
 * the viewport. The server still renders the children into the RSC payload, but
 * keeping them out of the initial DOM tree means their JavaScript doesn't run on
 * load — cutting Total Blocking Time so the above-the-fold LCP can paint sooner.
 *
 * A reserved minHeight (released once mounted) avoids layout shift.
 */
export default function LazyMount({
  children,
  minHeight,
  rootMargin = '400px',
}: {
  children: ReactNode;
  minHeight: number | Record<string, number>;
  rootMargin?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [show, setShow] = useState(false);
  const [empty, setEmpty] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    // No IntersectionObserver (old browsers/SSR edge) → render immediately.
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

  // Sections may legitimately render nothing (e.g. no discounted products right
  // now). Without this, the reserved floor would leave a permanent blank band on
  // the page — watch the child list (it can swap late via Suspense streaming) and
  // release the floor when the section settles as empty.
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

  // Keep the reserved minHeight as a permanent floor (not released to undefined on
  // mount). Releasing it let the box collapse/grow as real content swapped in,
  // pushing everything below and producing large layout shifts (CLS). As a floor
  // the box can still grow for taller content but never collapses, removing the
  // shrink-shift class entirely. The one exception is a section that settled as
  // empty (see above), where holding the floor would just be dead whitespace.
  return (
    <Box
      ref={ref}
      aria-busy={!show}
      sx={{
        minHeight: empty ? 0 : minHeight,
        transition: 'min-height 180ms ease',
      }}
    >
      {show ? (
        children
      ) : (
        <Stack
          aria-label="در حال بارگذاری بخش"
          spacing={1.25}
          sx={{
            height: '100%',
            minHeight,
            p: { xs: 1.5, md: 2 },
            border: 1,
            borderColor: 'divider',
            borderRadius: 1,
            bgcolor: 'background.paper',
          }}
        >
          <Skeleton variant="text" width="22%" height={28} />
          <Skeleton variant="rounded" sx={{ flex: 1, minHeight: 96 }} />
        </Stack>
      )}
    </Box>
  );
}
