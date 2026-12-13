'use client';

import { createPortal } from 'react-dom';
import { useEffect, useId, useRef, useState, type CSSProperties } from 'react';
import { X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogOverlay,
  DialogTitle,
} from '@/components/ui/dialog';

type Props = {
  src?: string | null;
  alt?: string;
  width?: number;
  height?: number;
  /** Size (px) of the floating zoom preview. */
  zoom?: number;
  style?: CSSProperties;
};

const FALLBACK = '/placeholder.jpg';

/**
 * A thumbnail that magnifies on hover (desktop) and opens a full-screen image
 * on touch. The hover preview is portaled to the body so table overflow cannot
 * clip it, and its position is kept inside the viewport.
 */
export default function ZoomableImage({
  src,
  alt = '',
  width = 40,
  height = 40,
  zoom = 320,
  style,
}: Props) {
  const ref = useRef<HTMLImageElement | null>(null);
  const [hovering, setHovering] = useState(false);
  const [pos, setPos] = useState({ left: 0, top: 0 });
  const [open, setOpen] = useState(false);
  const [canHover, setCanHover] = useState(true);
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const dialogTitleId = useId();

  useEffect(() => {
    setCanHover(window.matchMedia('(hover: hover)').matches);
  }, []);

  const requestedUrl = src || FALLBACK;
  const url = failedSrc === requestedUrl ? FALLBACK : requestedUrl;

  function computePos() {
    const rect = ref.current?.getBoundingClientRect();
    if (!rect) return;
    const margin = 12;
    let left = rect.right + margin;
    if (left + zoom > window.innerWidth) left = rect.left - zoom - margin;
    if (left < margin) left = Math.max(margin, (window.innerWidth - zoom) / 2);
    let top = rect.top + rect.height / 2 - zoom / 2;
    top = Math.min(Math.max(margin, top), window.innerHeight - zoom - margin);
    setPos({ left, top });
  }

  function openOnTouch() {
    if (!canHover) setOpen(true);
  }

  const preview =
    hovering && canHover && typeof document !== 'undefined'
      ? createPortal(
          <div
            aria-hidden="true"
            className="pointer-events-none fixed z-[1500] overflow-hidden rounded-xl border-2 border-card bg-card shadow-2xl"
            style={{ left: pos.left, top: pos.top, width: zoom, height: zoom }}
          >
            <img src={url} alt="" className="size-full bg-background object-contain" />
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      <img
        ref={ref}
        src={url}
        onError={() => {
          if (url !== FALLBACK) setFailedSrc(requestedUrl);
        }}
        loading="lazy"
        alt={alt}
        width={width}
        height={height}
        style={{
          width,
          height,
          borderRadius: 6,
          objectFit: 'cover',
          cursor: 'zoom-in',
          flexShrink: 0,
          ...style,
        }}
        onMouseEnter={() => {
          if (!canHover) return;
          computePos();
          setHovering(true);
        }}
        onMouseLeave={() => setHovering(false)}
        onClick={(event) => {
          if (!canHover) {
            event.preventDefault();
            event.stopPropagation();
            openOnTouch();
          }
        }}
        onKeyDown={(event) => {
          if (!canHover && (event.key === 'Enter' || event.key === ' ')) {
            event.preventDefault();
            openOnTouch();
          }
        }}
        role={canHover ? undefined : 'button'}
        tabIndex={canHover ? undefined : 0}
        aria-label={!canHover ? `نمایش بزرگ‌تر ${alt || 'تصویر'}` : undefined}
      />

      {preview}

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogOverlay className="bg-foreground/35 backdrop-blur-[3px]" />
        <DialogContent
          aria-labelledby={dialogTitleId}
          className="w-[calc(100%-2rem)] max-w-[560px] overflow-hidden p-2 sm:p-3"
        >
          <DialogTitle id={dialogTitleId} className="sr-only">
            نمایش تصویر {alt || 'محصول'}
          </DialogTitle>
          <div className="relative rounded-lg bg-background p-1">
            <img
              src={url}
              alt={alt}
              onClick={() => setOpen(false)}
              className="block max-h-[78dvh] w-full cursor-zoom-out object-contain"
            />
            <DialogClose asChild>
              <Button
                type="button"
                variant="secondary"
                size="icon"
                aria-label="بستن تصویر"
                className="absolute end-3 top-3 size-11 rounded-full border bg-card/95 shadow-sm hover:bg-card"
              >
                <X aria-hidden="true" className="size-5" />
              </Button>
            </DialogClose>
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
