'use client';

import { useEffect, useState } from 'react';
import { Bell } from 'lucide-react';

import CurrencyMark from '@/components/product/currency-mark';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import { FORMATTER } from './view-client-helpers';

type MobilePurchaseBarProps = {
  price?: number;
  inStock: boolean;
  isPerUnit?: boolean;
  unitOfMeasure?: string;
  onAddToCart: () => void;
  onNotify?: () => void;
};

/**
 * A single fallback CTA for the moment the main buy box leaves the viewport.
 * The component owns its spacer so an invisible bar never reserves page space.
 */
export default function MobilePurchaseBar({
  price,
  inStock,
  isPerUnit = false,
  unitOfMeasure,
  onAddToCart,
  onNotify,
}: MobilePurchaseBarProps) {
  const [isPrimaryActionVisible, setIsPrimaryActionVisible] = useState(true);

  useEffect(() => {
    const primaryAction = document.getElementById('product-primary-purchase-action');
    if (!primaryAction || typeof IntersectionObserver === 'undefined') return;

    const observer = new IntersectionObserver(
      ([entry]) => setIsPrimaryActionVisible(entry.intersectionRatio >= 0.5),
      { threshold: 0.5 },
    );
    observer.observe(primaryAction);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const bar = document.getElementById('mobile-purchase-bar');
    if (!bar || isPrimaryActionVisible || typeof ResizeObserver === 'undefined') {
      document.documentElement.style.removeProperty('--mobile-purchase-bar-height');
      return;
    }

    const updateHeight = () => {
      const height = Math.ceil(bar.getBoundingClientRect().height);
      if (height > 0) {
        document.documentElement.style.setProperty('--mobile-purchase-bar-height', `${height}px`);
      }
    };
    updateHeight();
    const observer = new ResizeObserver(updateHeight);
    observer.observe(bar);
    return () => {
      observer.disconnect();
      document.documentElement.style.removeProperty('--mobile-purchase-bar-height');
    };
  }, [isPrimaryActionVisible]);

  return (
    <>
      <div
        id="mobile-purchase-bar"
        role="region"
        aria-label="خرید سریع"
        className={cn(
          'fixed z-[1090] items-center border-t border-border bg-card px-3 py-2 shadow-[0_-8px_24px_rgba(16,16,16,.1)] sm:px-4',
          'inset-x-0 bottom-[calc(56px+env(safe-area-inset-bottom,0px))] min-h-16',
          'min-[900px]:bottom-6 min-[900px]:left-1/2 min-[900px]:right-auto min-[900px]:w-[min(520px,calc(100vw-48px))] min-[900px]:-translate-x-1/2 min-[900px]:rounded-2xl min-[900px]:border min-[900px]:shadow-[0_16px_44px_rgba(16,16,16,.18)]',
          isPrimaryActionVisible ? 'hidden' : 'flex',
        )}
      >
        <div className="flex w-full items-center gap-2 sm:gap-3">
          <div className="min-w-0 flex-none">
            {inStock ? (
              <>
                <p className="text-xs leading-tight text-muted-foreground">
                  {isPerUnit && unitOfMeasure ? 'هر ' + unitOfMeasure : 'قیمت'}
                </p>
                <p className="mt-1 flex items-center gap-1 whitespace-nowrap text-sm font-extrabold leading-tight sm:text-base">
                  {FORMATTER.format(Math.max(0, Math.floor(price ?? 0)))}
                  <CurrencyMark size={18} />
                </p>
              </>
            ) : (
              <p className="text-sm font-bold text-muted-foreground">فعلاً ناموجود</p>
            )}
          </div>

          {inStock ? (
            <Button
              type="button"
              size="lg"
              onClick={onAddToCart}
              className="min-h-12 min-w-0 flex-1 rounded-lg text-[13px] font-bold shadow-none sm:text-sm"
            >
              افزودن به سبد خرید
            </Button>
          ) : (
            <Button
              type="button"
              size="lg"
              onClick={onNotify}
              className="min-h-12 min-w-0 flex-1 rounded-lg text-[13px] font-bold sm:text-sm"
            >
              <Bell aria-hidden="true" className="size-4" />
              خبرم کن
            </Button>
          )}
        </div>
      </div>
      <div
        id="mobile-purchase-bar-spacer"
        aria-hidden="true"
        className={cn(
          'h-[var(--mobile-purchase-bar-height,68px)] min-[900px]:hidden',
          isPrimaryActionVisible ? 'hidden' : 'block',
        )}
      />
    </>
  );
}
