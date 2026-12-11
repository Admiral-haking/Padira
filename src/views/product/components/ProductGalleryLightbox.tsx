'use client';

import { ChevronLeft, ChevronRight, X } from 'lucide-react';
import Image from 'next/image';
import { useEffect, useState } from 'react';

import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogOverlay,
  DialogTitle,
} from '@/components/ui/dialog';
import type { ProductVariantMedia } from '../data';
import { getThumbnailSource } from './view-client-helpers';

type ProductGalleryLightboxProps = {
  open: boolean;
  onClose: () => void;
  title: string;
  media: ProductVariantMedia[];
  startIndex: number;
};

/** Fullscreen image viewer with click-to-zoom, keyboard navigation and thumbnails. */
export default function ProductGalleryLightbox({
  open,
  onClose,
  title,
  media,
  startIndex,
}: ProductGalleryLightboxProps) {
  const [index, setIndex] = useState(startIndex);
  const [zoom, setZoom] = useState<{ on: boolean; x: number; y: number }>({
    on: false,
    x: 50,
    y: 50,
  });

  useEffect(() => {
    if (open) {
      setIndex(startIndex);
      setZoom({ on: false, x: 50, y: 50 });
    }
  }, [open, startIndex]);

  const step = (delta: number) => {
    setZoom({ on: false, x: 50, y: 50 });
    setIndex((current) => (current + delta + media.length) % media.length);
  };

  useEffect(() => {
    if (!open) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'ArrowLeft') step(1);
      if (event.key === 'ArrowRight') step(-1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [open, media.length]);

  const current = media[index];
  const source = current?.fullUrl ?? getThumbnailSource(current ?? {});

  const floatingButtonClass =
    'absolute z-20 inline-flex size-11 items-center justify-center rounded-full border border-border bg-card/95 text-foreground shadow-sm backdrop-blur-md transition-colors hover:bg-card focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring';

  return (
    <Dialog open={open} onOpenChange={(nextOpen) => !nextOpen && onClose()}>
      <DialogOverlay className="bg-black/45 backdrop-blur-md" />
      <DialogContent
        dir="rtl"
        aria-labelledby="product-gallery-lightbox-title"
        className="inset-x-0 top-0 h-dvh max-h-dvh w-full max-w-none -translate-y-0 overflow-hidden rounded-none border-0 p-0 min-[576px]:inset-x-3 min-[576px]:top-1/2 min-[576px]:h-[min(calc(100dvh-24px),760px)] min-[576px]:max-h-[min(calc(100dvh-24px),760px)] min-[576px]:w-[min(calc(100vw-24px),1120px)] min-[576px]:-translate-y-1/2 min-[576px]:rounded-2xl min-[576px]:border min-[576px]:border-border"
      >
        <DialogTitle id="product-gallery-lightbox-title" className="sr-only">
          تصاویر {title}
        </DialogTitle>

        <div className="relative h-full bg-background">
          <DialogClose aria-label="بستن" className={`${floatingButtonClass} end-3 top-3`}>
            <X aria-hidden="true" className="size-5" />
          </DialogClose>

          <div
            onClick={(event) => {
              const rect = event.currentTarget.getBoundingClientRect();
              setZoom((previous) => ({
                on: !previous.on,
                x: ((event.clientX - rect.left) / rect.width) * 100,
                y: ((event.clientY - rect.top) / rect.height) * 100,
              }));
            }}
            className={`relative h-full overflow-hidden bg-muted/50 ${zoom.on ? 'cursor-zoom-out' : 'cursor-zoom-in'}`}
          >
            {source ? (
              <Image
                key={source}
                alt={`${title} — تصویر ${index + 1}`}
                src={source}
                fill
                sizes="100vw"
                className="object-contain motion-reduce:transition-none"
                style={{
                  padding: 'clamp(18px, 4vw, 64px)',
                  transform: zoom.on ? 'scale(2)' : 'scale(1)',
                  transformOrigin: `${zoom.x}% ${zoom.y}%`,
                  transition: 'transform 220ms ease',
                }}
              />
            ) : null}
          </div>

          {media.length > 1 ? (
            <>
              <button
                type="button"
                aria-label="تصویر بعدی"
                onClick={() => step(1)}
                className={`${floatingButtonClass} start-3 top-1/2 -translate-y-1/2`}
              >
                <ChevronRight aria-hidden="true" className="size-5" />
              </button>
              <button
                type="button"
                aria-label="تصویر قبلی"
                onClick={() => step(-1)}
                className={`${floatingButtonClass} end-3 top-1/2 -translate-y-1/2`}
              >
                <ChevronLeft aria-hidden="true" className="size-5" />
              </button>

              <div className="absolute inset-x-0 bottom-4 z-20 flex justify-center gap-2 overflow-x-auto px-4 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                {media.map((item, itemIndex) => (
                  <button
                    key={`${item.id}-${itemIndex}`}
                    type="button"
                    aria-label={`تصویر ${itemIndex + 1}`}
                    aria-current={itemIndex === index ? 'true' : undefined}
                    onClick={() => {
                      setZoom({ on: false, x: 50, y: 50 });
                      setIndex(itemIndex);
                    }}
                    className={`relative size-[54px] shrink-0 overflow-hidden rounded-lg border-2 bg-card p-1 ${
                      itemIndex === index ? 'border-accent' : 'border-border'
                    }`}
                  >
                    <Image
                      alt=""
                      src={getThumbnailSource(item)}
                      fill
                      sizes="54px"
                      className="object-contain p-1"
                    />
                  </button>
                ))}
              </div>
            </>
          ) : null}
        </div>
      </DialogContent>
    </Dialog>
  );
}
