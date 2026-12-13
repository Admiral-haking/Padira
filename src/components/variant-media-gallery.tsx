'use client';

import { useId, useState } from 'react';
import { Images, X } from 'lucide-react';

import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogOverlay,
  DialogTitle,
} from '@/components/ui/dialog';
import ZoomableImage from './zoomable-image';

type Props = {
  mediaIds?: string[];
  alt: string;
  size?: number;
};

/** Variant thumbnail with a hover zoom and an accessible image gallery. */
export default function VariantMediaGallery({ mediaIds = [], alt, size = 48 }: Props) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const dialogTitleId = useId();
  const ids = Array.from(new Set(mediaIds.filter(Boolean)));
  const urls = ids.map((id) => `/api/media/${id}`);
  const primary = urls[0];

  if (!primary) return <ZoomableImage alt={alt} width={size} height={size} />;

  return (
    <>
      <div className="relative flex shrink-0 items-center">
        <ZoomableImage src={primary} width={size} height={size} alt={alt} zoom={360} />
        <Button
          type="button"
          size="icon"
          variant="outline"
          aria-label={`گالری تصاویر ${alt}`}
          title={`مشاهده ${urls.length.toLocaleString('fa-IR')} تصویر`}
          onClick={() => {
            setActive(0);
            setOpen(true);
          }}
          className="absolute -bottom-1.5 -end-1.5 size-6 rounded-full border bg-card shadow-sm hover:bg-muted"
        >
          <Images aria-hidden="true" className="size-3.5" />
        </Button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        <DialogOverlay className="bg-foreground/35 backdrop-blur-[3px]" />
        <DialogContent
          aria-labelledby={dialogTitleId}
          className="w-[calc(100%-2rem)] max-w-3xl p-4 sm:p-6"
        >
          <div className="mb-4 flex min-w-0 items-center justify-between gap-3 pe-10">
            <DialogTitle id={dialogTitleId} className="truncate text-right">
              {alt}
            </DialogTitle>
            <DialogClose asChild>
              <Button type="button" size="icon" variant="ghost" aria-label="بستن گالری">
                <X aria-hidden="true" className="size-5" />
              </Button>
            </DialogClose>
          </div>
          <img
            src={urls[active] || primary}
            alt={`${alt} تصویر ${active + 1}`}
            className="h-[min(62dvh,560px)] w-full rounded-md bg-muted object-contain"
          />
          <div className="mt-4 flex flex-wrap gap-2">
            {urls.map((url, index) => (
              <button
                key={url}
                type="button"
                aria-label={`انتخاب تصویر ${index + 1}`}
                aria-pressed={index === active}
                onClick={() => setActive(index)}
                className={`size-16 overflow-hidden rounded-md border-2 bg-muted transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 ${
                  index === active ? 'border-primary' : 'border-transparent hover:border-border'
                }`}
              >
                <img
                  src={url}
                  alt={`${alt} تصویر ${index + 1}`}
                  loading="lazy"
                  className="size-full object-cover"
                />
              </button>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
