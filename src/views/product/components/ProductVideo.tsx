'use client';

import { PlayCircle, Video } from 'lucide-react';
import { useMemo, useState } from 'react';

import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger,
} from '@/components/ui/accordion';

type ProductVideoProps = {
  url?: string;
  title: string;
};

type Resolved = { kind: 'iframe'; src: string } | { kind: 'file'; src: string } | { kind: 'none' };

function resolveVideo(rawUrl?: string): Resolved {
  const url = rawUrl?.trim();
  if (!url) return { kind: 'none' };

  if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(url)) {
    return { kind: 'file', src: url };
  }

  const youtube = url.match(
    /(?:youtube\.com\/(?:watch\?v=|embed\/)|youtu\.be\/)([A-Za-z0-9_-]{6,})/,
  );
  if (youtube) {
    return { kind: 'iframe', src: 'https://www.youtube.com/embed/' + youtube[1] };
  }

  const aparat = url.match(/aparat\.com\/v\/([A-Za-z0-9]+)/);
  if (aparat) {
    return {
      kind: 'iframe',
      src: 'https://www.aparat.com/video/video/embed/videohash/' + aparat[1] + '/vt/frame',
    };
  }

  return { kind: 'none' };
}

/** Lazy product video; the media element loads only after the shopper requests playback. */
export default function ProductVideo({ url, title }: ProductVideoProps) {
  const resolved = useMemo(() => resolveVideo(url), [url]);
  const [active, setActive] = useState(false);

  if (resolved.kind === 'none') return null;

  return (
    <Accordion
      type="single"
      collapsible
      className="mt-2 rounded-xl border border-border bg-card md:mt-3"
    >
      <AccordionItem value="product-video" className="border-0">
        <AccordionTrigger className="min-h-12 px-3 py-3 text-start hover:no-underline md:px-4">
          <span className="flex min-w-0 items-center gap-2">
            <Video aria-hidden="true" className="size-5 shrink-0 text-accent" />
            <span className="min-w-0">
              <span className="block text-[15px] font-bold">ویدئوی محصول</span>
              <span className="mt-1 block text-xs font-normal text-muted-foreground">
                نمایش ویدئو در صورت نیاز
              </span>
            </span>
          </span>
        </AccordionTrigger>
        <AccordionContent className="px-3 pb-3 md:px-4">
          <div className="relative aspect-video w-full overflow-hidden rounded-xl bg-slate-950">
            {!active ? (
              <button
                type="button"
                aria-label={'پخش ویدئوی ' + title}
                onClick={() => setActive(true)}
                className="absolute inset-0 grid place-items-center bg-gradient-to-br from-primary/40 via-accent/30 to-slate-950/60 text-white transition-colors hover:from-primary/50"
              >
                <PlayCircle aria-hidden="true" className="size-[72px] opacity-95" />
              </button>
            ) : resolved.kind === 'iframe' ? (
              <iframe
                src={resolved.src + (resolved.src.includes('?') ? '&' : '?') + 'autoplay=1'}
                title={'ویدئوی ' + title}
                allow="autoplay; encrypted-media; fullscreen"
                allowFullScreen
                loading="lazy"
                className="absolute inset-0 size-full border-0"
              />
            ) : (
              <video
                src={resolved.src}
                controls
                autoPlay
                playsInline
                className="absolute inset-0 size-full"
              />
            )}
          </div>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}
