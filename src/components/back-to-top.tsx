'use client';

import KeyboardArrowUpRoundedIcon from '@mui/icons-material/KeyboardArrowUpRounded';
import { IconButton } from '@mui/material';
import { useEffect, useState } from 'react';

/** Appear only once the page top is genuinely out of reach — one viewport down. */
const SHOW_AFTER_VIEWPORTS = 1;

/**
 * Floating "back to top" control for long listing and detail pages.
 *
 * Sits above the mobile purchase bar rather than beside it: that bar is
 * `position: fixed; bottom: 0` with `zIndex: appBar` on phones
 * (`MobilePurchaseBar`), so a button anchored to `bottom: 16` would land on top
 * of the buy button — the one control that must never be obstructed. The offset
 * clears the bar's height plus the safe-area inset it already reserves.
 *
 * Visibility is plain CSS rather than a MUI `Fade`. `Fade` drives its enter
 * transition through requestAnimationFrame, which does not run while the page is
 * not compositing (background tab, hidden preview pane) — the button then stays
 * stuck at opacity 0 even after the scroll listener has flipped the state. A CSS
 * transition needs no frame callback and is cheaper besides.
 */
export default function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    // Deliberately not wrapped in requestAnimationFrame either: the work is one
    // comparison against two cached numbers, and React coalesces the repeated
    // no-op setState calls a scroll produces.
    const onScroll = () => {
      setVisible(window.scrollY > window.innerHeight * SHOW_AFTER_VIEWPORTS);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <IconButton
      aria-label="بازگشت به بالای صفحه"
      aria-hidden={!visible}
      onClick={() =>
        window.scrollTo({
          top: 0,
          // Respect a reduced-motion preference: a long smooth scroll is exactly
          // the kind of motion that triggers discomfort.
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
            ? 'auto'
            : 'smooth',
        })
      }
      // Out of the tab order while hidden, so keyboard users never land on a
      // control they cannot see.
      tabIndex={visible ? 0 : -1}
      sx={{
        position: 'fixed',
        insetInlineStart: 16,
        // The product purchase bar can wrap and grow on narrow phones. Read its
        // measured height instead of relying on a fixed offset that can cover
        // the price or CTA.
        bottom: {
          xs: 'calc(var(--mobile-purchase-bar-height, 0px) + 56px + env(safe-area-inset-bottom, 0px) + 16px)',
          md: 24,
        },
        zIndex: (theme) => theme.zIndex.appBar - 1,
        width: 40,
        height: 40,
        bgcolor: 'background.paper',
        color: 'text.secondary',
        border: '1px solid',
        borderColor: 'divider',
        // این دکمه روی محتوا شناور است، پس یک سایهٔ نرم لازم دارد تا از متنِ
        // زیرش جدا شود؛ اما elevation پیش‌فرض MUI (سه لایه سایهٔ تیره) برای یک
        // سایت تخت و سفید زیادی سنگین بود.
        boxShadow: '0 2px 8px rgba(16, 16, 16, 0.08)',
        opacity: visible ? 1 : 0,
        // `visibility` is a discrete property — transitioning it does not
        // interpolate, it just pins the old value for the duration. Only opacity
        // is animated; visibility flips at once so the control is immediately
        // real (or immediately gone) for hit-testing and assistive tech.
        visibility: visible ? 'visible' : 'hidden',
        pointerEvents: visible ? 'auto' : 'none',
        transition: 'opacity 200ms ease',
        '&:hover': { bgcolor: 'background.paper', color: 'text.primary' },
      }}
    >
      <KeyboardArrowUpRoundedIcon />
    </IconButton>
  );
}
