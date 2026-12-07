'use client';

import Image, { type ImageProps } from 'next/image';
import { useEffect, useState } from 'react';
import styles from './image.module.css';

type OptimizedImageProps = ImageProps & {
  containerStyle?: React.CSSProperties;
  fallbackSrc?: ImageProps['src'];
};

export default function OptimizedImage(props: OptimizedImageProps) {
  const {
    containerStyle,
    fallbackSrc,
    style,
    onLoad,
    onError,
    alt,
    loading,
    decoding,
    priority,
    fetchPriority,
    quality,
    ...imageProps
  } = props;

  // Images reaching this component have already been through one lossy pass
  // (the media route returns WebP). Next's default re-encode at 75 stacked a
  // second one on top, which is what made product photos look soft and blotchy.
  // Must be a value listed in `images.qualities` in next.config.ts.
  const resolvedQuality = quality ?? 90;

  const [isLoaded, setIsLoaded] = useState(false);
  const [currentSrc, setCurrentSrc] = useState(props.src);

  const hasDimensions = !!(props.width && props.height);
  const aspectRatio = hasDimensions ? Number(props.width) / Number(props.height) : undefined;

  useEffect(() => {
    setCurrentSrc(props.src);
    setIsLoaded(false);
  }, [props.src]);

  const resolvedAlt = typeof alt === 'string' ? alt : '';
  const resolvedLoading = priority ? undefined : (loading ?? 'lazy');
  const resolvedDecoding = decoding ?? 'async';
  const resolvedFetchPriority = fetchPriority ?? (priority ? 'high' : 'auto');
  // A `fill` image with no `sizes` makes Next.js generate a srcset assuming the
  // image spans the full viewport width (100vw) — so it can download a 1920px file
  // for a tiny thumbnail. Most fills here are small grid/category cells, so default
  // to a modest responsive size. Callers that need a different size still win
  // because their explicit `sizes` is spread via {...imageProps} below.
  const fillSizes =
    props.fill && !(imageProps as { sizes?: string }).sizes
      ? '(max-width: 600px) 45vw, (max-width: 900px) 30vw, 220px'
      : undefined;

  // Important images (priority / high fetch priority) must paint immediately from
  // the SSR HTML — don't hide them at opacity:0 waiting for the client onLoad,
  // which only fires after hydration and delays above-the-fold paint.
  const isImportant = priority === true || fetchPriority === 'high';
  const showImage = isImportant || isLoaded;

  return (
    <div
      style={{
        position: 'relative',
        overflow: 'hidden',
        width: props.fill ? '100%' : props.width || '100%',
        height: props.fill ? '100%' : props.height || 'auto',
        aspectRatio: props.fill ? undefined : aspectRatio,
        backgroundColor: 'rgba(var(--mui-palette-text-secondaryChannel) / 0.12)',
        borderRadius: 1,
        ...(containerStyle || {}),
      }}
      aria-label={resolvedAlt ? `تصویر ${resolvedAlt}` : 'تصویر'}
    >
      <Image
        sizes={fillSizes}
        {...imageProps}
        quality={resolvedQuality}
        src={currentSrc}
        alt={resolvedAlt}
        priority={priority}
        loading={resolvedLoading}
        decoding={resolvedDecoding}
        fetchPriority={resolvedFetchPriority}
        onLoad={(event) => {
          setIsLoaded(true);
          onLoad?.(event);
        }}
        onError={(event) => {
          if (fallbackSrc && currentSrc !== fallbackSrc) {
            setCurrentSrc(fallbackSrc);
            setIsLoaded(false);
          } else {
            setIsLoaded(true);
          }
          onError?.(event);
        }}
        style={{
          objectFit: props.fill ? 'cover' : 'contain',
          opacity: showImage ? 1 : 0,
          transition: isImportant ? undefined : 'opacity 220ms ease',
          ...(style || {}),
        }}
      />

      {!showImage && <div className={styles.shimmer} />}
    </div>
  );
}
