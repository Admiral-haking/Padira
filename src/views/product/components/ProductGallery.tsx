'use client';

import { RotateCw } from 'lucide-react';
import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useState } from 'react';

import { Button } from '@/components/ui/button';
import type { ProductVariantMedia } from '../data';
import ProductGalleryActions from './ProductGalleryActions';
import ProductGalleryLightbox from './ProductGalleryLightbox';
import ProductGalleryPager from './ProductGalleryPager';
import type { Product3DConfig } from './Product3DViewer';
import { getThumbnailSource } from './view-client-helpers';

// Three.js is only loaded after the shopper selects the 3D view.
const Product3DViewer = dynamic(() => import('./Product3DViewer'), {
  ssr: false,
  loading: () => <div className="h-full w-full animate-pulse bg-muted" />,
});

type ProductGalleryProps = {
  title: string;
  productId: string;
  activeImage: string;
  thumbnails: ProductVariantMedia[];
  onThumbnailClick: (media: ProductVariantMedia) => void;
  model3d?: Product3DConfig;
};

/** Product images with responsive thumbnails, 3D view and fullscreen zoom. */
export default function ProductGallery({
  title,
  productId,
  activeImage,
  thumbnails,
  onThumbnailClick,
  model3d,
}: ProductGalleryProps) {
  const [mode, setMode] = useState<'images' | '3d'>('images');
  const [lightbox, setLightbox] = useState<{ open: boolean; index: number }>({
    open: false,
    index: 0,
  });

  const activeIndex = Math.max(
    0,
    thumbnails.findIndex((media) => (media.fullUrl ?? getThumbnailSource(media)) === activeImage),
  );
  const slides: ProductVariantMedia[] = thumbnails.length
    ? thumbnails
    : [{ id: 'placeholder', fullUrl: activeImage, previewUrl: activeImage }];

  const openLightbox = (index: number) => setLightbox({ open: true, index });

  return (
    <>
      <div className="relative block md:hidden">
        <ProductGalleryActions productId={productId} title={title} />
        {model3d ? (
          <Button
            variant={mode === '3d' ? 'default' : 'outline'}
            onClick={() => setMode((current) => (current === '3d' ? 'images' : '3d'))}
            className="absolute start-2.5 top-2.5 z-30 min-h-11 shadow-sm"
          >
            <RotateCw aria-hidden="true" className="size-4" />
            {mode === '3d' ? 'نمایش تصاویر' : 'نمایش سه‌بعدی'}
          </Button>
        ) : null}
        {mode === '3d' && model3d ? (
          <div className="h-[min(100vw,500px)] min-h-[320px] overflow-hidden">
            <Product3DViewer title={title} config={model3d} />
          </div>
        ) : (
          <ProductGalleryPager title={title} media={slides} onOpen={openLightbox} />
        )}
      </div>

      <div className="hidden min-w-0 flex-row gap-3 md:flex">
        {thumbnails.length > 1 || model3d ? (
          <GalleryThumbnailRail
            thumbnails={thumbnails}
            activeIndex={activeIndex}
            mode={mode}
            show3D={Boolean(model3d)}
            onSelect={(media) => {
              setMode('images');
              onThumbnailClick(media);
            }}
            onShow3D={() => setMode('3d')}
          />
        ) : null}

        <div className="relative min-w-0 flex-1">
          <ProductGalleryActions productId={productId} title={title} />
          {mode === '3d' && model3d ? (
            <div className="mx-auto aspect-[5/6] max-h-[720px] w-full max-w-[600px] overflow-hidden">
              <Product3DViewer title={title} config={model3d} />
            </div>
          ) : (
            <button
              type="button"
              onClick={() => openLightbox(activeIndex)}
              aria-label="بزرگ‌نمایی تصویر محصول"
              className="group relative mx-auto block aspect-[5/6] max-h-[720px] w-full max-w-[600px] cursor-zoom-in overflow-hidden border-0 bg-muted/50 p-0"
            >
              <Image
                key={activeImage}
                alt={title}
                src={activeImage}
                fill
                priority
                sizes="(max-width: 899px) 100vw, (max-width: 1535px) 40vw, 600px"
                className="object-contain transition-transform duration-300 motion-reduce:transition-none group-hover:scale-[1.08] motion-reduce:group-hover:scale-100"
                style={{ padding: 'clamp(2px, 0.8vw, 10px)' }}
              />
            </button>
          )}
        </div>
      </div>

      <ProductGalleryLightbox
        open={lightbox.open}
        onClose={() => setLightbox((previous) => ({ ...previous, open: false }))}
        title={title}
        media={slides}
        startIndex={lightbox.index}
      />
    </>
  );
}

function GalleryThumbnailRail({
  thumbnails,
  activeIndex,
  mode,
  show3D,
  onSelect,
  onShow3D,
}: {
  thumbnails: ProductVariantMedia[];
  activeIndex: number;
  mode: 'images' | '3d';
  show3D: boolean;
  onSelect: (media: ProductVariantMedia) => void;
  onShow3D: () => void;
}) {
  return (
    <div
      role="list"
      aria-label="تصاویر محصول"
      className="flex max-h-[460px] shrink-0 flex-col gap-2 overflow-y-auto pe-1 [scrollbar-width:thin]"
    >
      {thumbnails.map((media, index) => {
        const thumbSrc = getThumbnailSource(media);
        const isActive = index === activeIndex;
        return (
          <button
            type="button"
            role="listitem"
            key={`${media.id}-${index}`}
            onClick={() => onSelect(media)}
            onMouseEnter={() => onSelect(media)}
            aria-label={`نمایش تصویر ${index + 1} از ${thumbnails.length}`}
            aria-current={isActive ? 'true' : undefined}
            className={`relative size-[62px] shrink-0 overflow-hidden rounded-lg border-2 bg-muted/50 p-1 transition-colors hover:border-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
              isActive ? 'border-accent' : 'border-border'
            }`}
          >
            <Image alt="" src={thumbSrc} fill sizes="62px" className="object-contain p-0.5" />
          </button>
        );
      })}
      {show3D ? (
        <button
          type="button"
          onClick={onShow3D}
          aria-label="نمایش سه‌بعدی کالا"
          aria-current={mode === '3d' ? 'true' : undefined}
          className={`grid size-[62px] shrink-0 place-items-center rounded-lg border-2 p-1 text-foreground ${
            mode === '3d'
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border bg-card'
          }`}
        >
          <span className="flex flex-col items-center">
            <RotateCw aria-hidden="true" className="size-4" />
            <span className="text-xs font-black">۳۶۰°</span>
          </span>
        </button>
      ) : null}
    </div>
  );
}
