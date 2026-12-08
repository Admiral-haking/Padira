import Image from 'next/image';
import type { ReactNode } from 'react';

import ContextHelpButton from '@/components/help/context-help-button';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { cn } from '@/lib/utils';

type SectionCardProps = {
  id?: string;
  title: string;
  /** Optional illustrated heading while retaining the real text for accessibility. */
  titleImageSrc?: string;
  subtitle?: string;
  /** Rendered at the inline-end of the title row (e.g. a "see all" link). */
  action?: ReactNode;
  /** Colour of the accent bar beside the heading. */
  accent?: 'secondary' | 'success';
  /** Drops the inner padding for children that manage their own edges (carousels). */
  flush?: boolean;
  /** Bani-style homepage surface treatment. */
  variant?: 'plain' | 'highlight' | 'flash';
  children: ReactNode;
};

/**
 * Shared shadcn surface for public sections.
 *
 * Product rails, category pages and the homepage all use the same semantic
 * card contract. MUI remains inside legacy children where their data contracts
 * still require it, but the surface/chrome belongs to the shadcn layer.
 */
export default function SectionCard({
  id,
  title,
  titleImageSrc,
  subtitle,
  action,
  accent = 'secondary',
  flush = false,
  variant = 'plain',
  children,
}: SectionCardProps) {
  const headingId = id ? `${id}-title` : undefined;
  const isFlash = variant === 'flash';
  const isHighlight = variant === 'highlight';

  return (
    <Card
      id={id}
      aria-labelledby={headingId}
      data-accent={accent}
      data-variant={variant}
      className={cn(
        'flex flex-col gap-0 overflow-hidden rounded-xl border py-0 shadow-none',
        isFlash
          ? 'border-primary-foreground/15 bg-primary text-primary-foreground'
          : isHighlight
            ? 'border-border bg-secondary/25 text-card-foreground'
            : 'border-border bg-card text-card-foreground',
      )}
    >
      <CardHeader
        className={cn(
          'flex flex-row items-center justify-between gap-4',
          flush ? 'px-4 pb-0 pt-4 sm:px-5 sm:pt-5' : 'px-4 pb-0 pt-4 sm:px-5 sm:pt-5',
        )}
      >
        <div className="min-w-0">
          {titleImageSrc ? (
            <h2 id={headingId} className="m-0 leading-none">
              <span className="relative block h-12 w-[min(43vw,190px)] sm:h-14 sm:w-[230px] lg:h-16 lg:w-[270px]">
                <Image
                  src={titleImageSrc}
                  alt={title}
                  fill
                  unoptimized
                  sizes="(max-width: 600px) 43vw, 270px"
                  className="object-contain object-right"
                />
              </span>
            </h2>
          ) : (
            <h2
              id={headingId}
              className={cn(
                'text-base font-semibold leading-tight lg:text-lg',
                isFlash ? 'text-primary-foreground' : 'text-foreground',
              )}
            >
              {title}
            </h2>
          )}
          {subtitle ? (
            <CardDescription className={cn('mt-1', isFlash && 'text-primary-foreground/75')}>
              {subtitle}
            </CardDescription>
          ) : null}
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <ContextHelpButton label={title} />
          {action}
        </div>
      </CardHeader>
      <CardContent className={cn(flush ? 'p-0' : 'px-4 pb-4 pt-4 sm:px-5 sm:pb-5')}>
        {children}
      </CardContent>
    </Card>
  );
}
