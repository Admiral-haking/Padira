'use client';

import { useEffect, useState } from 'react';
import { ChevronUp } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

/** Appear only once the page top is genuinely out of reach — one viewport down. */
const SHOW_AFTER_VIEWPORTS = 1;

/**
 * Floating "back to top" control for long listing and detail pages.
 *
 * Sits above the mobile purchase bar rather than beside it. Its offset reads the
 * measured bar height and the safe-area inset, so the control never covers the
 * price or purchase button on narrow phones.
 */
export default function BackToTop() {
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    const onScroll = () => {
      setVisible(window.scrollY > window.innerHeight * SHOW_AFTER_VIEWPORTS);
    };
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  return (
    <Button
      type="button"
      variant="outline"
      size="icon"
      aria-label="بازگشت به بالای صفحه"
      aria-hidden={!visible}
      tabIndex={visible ? 0 : -1}
      onClick={() =>
        window.scrollTo({
          top: 0,
          behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches
            ? 'auto'
            : 'smooth',
        })
      }
      className={cn(
        'fixed start-4 z-[1099] size-10 rounded-full border-border bg-card text-muted-foreground shadow-[0_2px_8px_rgba(16,16,16,0.08)] transition-opacity duration-200 hover:bg-card hover:text-foreground bottom-[calc(var(--mobile-purchase-bar-height,0px)+56px+env(safe-area-inset-bottom,0px)+16px)] md:bottom-6',
        visible
          ? 'visible pointer-events-auto opacity-100'
          : 'invisible pointer-events-none opacity-0',
      )}
    >
      <ChevronUp aria-hidden="true" className="size-5" />
    </Button>
  );
}
