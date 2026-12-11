'use client';

import { Heart, Share2 } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { useWishlist } from '@/hooks/useWishlist';

type ProductGalleryActionsProps = {
  productId: string;
  title: string;
};

/** Share and wishlist actions floating over the product gallery. */
export default function ProductGalleryActions({ productId, title }: ProductGalleryActionsProps) {
  const { idSet, toggle } = useWishlist();
  const [shareStatus, setShareStatus] = useState('');
  const statusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const isSaved = idSet.has(productId);

  useEffect(
    () => () => {
      if (statusTimer.current) clearTimeout(statusTimer.current);
    },
    [],
  );

  const showShareStatus = (message: string) => {
    setShareStatus(message);
    if (statusTimer.current) clearTimeout(statusTimer.current);
    statusTimer.current = setTimeout(() => setShareStatus(''), 2500);
  };

  const handleShare = async () => {
    try {
      if (navigator.share) {
        await navigator.share({ title, url: window.location.href });
        return;
      }
      await navigator.clipboard.writeText(window.location.href);
      showShareStatus('لینک محصول کپی شد');
    } catch (error) {
      if (error instanceof DOMException && error.name === 'AbortError') return;
      showShareStatus('امکان اشتراک‌گذاری فعلاً وجود ندارد');
    }
  };

  const actionClass =
    'size-10 rounded-full bg-card text-muted-foreground shadow-md hover:bg-card hover:text-foreground';

  return (
    <div className="absolute start-6 top-10 z-20 flex flex-col gap-3">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label="اشتراک‌گذاری محصول"
        title={shareStatus || 'اشتراک‌گذاری'}
        onClick={handleShare}
        className={actionClass}
      >
        <Share2 aria-hidden="true" className="size-[19px]" />
      </Button>

      <Button
        type="button"
        variant="ghost"
        size="icon"
        aria-label={isSaved ? 'حذف از علاقه‌مندی‌ها' : 'افزودن به علاقه‌مندی‌ها'}
        title={isSaved ? 'حذف از علاقه‌مندی‌ها' : 'افزودن به علاقه‌مندی‌ها'}
        aria-pressed={isSaved}
        onClick={() => void toggle(productId)}
        className={`${actionClass} ${isSaved ? 'text-destructive hover:text-destructive' : ''}`}
      >
        <Heart
          aria-hidden="true"
          className="size-[19px]"
          fill={isSaved ? 'currentColor' : 'none'}
        />
      </Button>

      <output aria-live="polite" className="sr-only">
        {shareStatus}
      </output>
    </div>
  );
}
