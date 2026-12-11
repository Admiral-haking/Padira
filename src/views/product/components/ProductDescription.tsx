'use client';

import { ChevronDown } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import PdpSection from './PdpSection';

/** Collapsed height, in px. Roughly six lines — enough to judge relevance. */
const CLAMP_HEIGHT = 190;

type ProductDescriptionProps = {
  description?: string;
  /** Pre-sanitised HTML (server-side). When present, renders as markup. */
  descriptionHtml?: string;
};

const bodyClassName =
  'text-sm leading-[2.1] text-muted-foreground [&_h2]:text-[15px] [&_h2]:font-extrabold [&_h2]:leading-relaxed [&_h2]:text-foreground [&_h3]:text-[15px] [&_h3]:font-extrabold [&_h3]:leading-relaxed [&_h3]:text-foreground [&_ul]:pr-6 [&_ol]:pr-6 [&_li+li]:mt-2';

/** Product description with a measured, expandable preview. */
export default function ProductDescription({
  description,
  descriptionHtml,
}: ProductDescriptionProps) {
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const element = bodyRef.current;
    if (!element) return;
    const measure = () => setOverflows(element.scrollHeight > CLAMP_HEIGHT + 24);
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(element);
    return () => observer.disconnect();
  }, [description, descriptionHtml]);

  if (!descriptionHtml && !description) return null;

  const collapsed = overflows && !expanded;

  return (
    <PdpSection id="product-description" title="معرفی">
      <div className="relative">
        <div
          ref={bodyRef}
          className={cn('overflow-hidden', bodyClassName)}
          style={{ maxHeight: collapsed ? CLAMP_HEIGHT : undefined }}
        >
          {descriptionHtml ? (
            <div className={bodyClassName} dangerouslySetInnerHTML={{ __html: descriptionHtml }} />
          ) : (
            <div className={cn(bodyClassName, 'whitespace-pre-line')}>{description}</div>
          )}
        </div>

        {collapsed ? (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[72px] bg-gradient-to-t from-card via-card/80 to-transparent"
          />
        ) : null}
      </div>

      {overflows ? (
        <Button
          type="button"
          size="sm"
          variant="link"
          aria-expanded={expanded}
          onClick={() => setExpanded((previous) => !previous)}
          className="mt-2 min-h-11 px-2 text-[13px] font-bold text-accent"
        >
          {expanded ? 'بستن' : 'مشاهده بیشتر'}
          <ChevronDown
            aria-hidden="true"
            className={cn(
              'size-4 transition-transform duration-200 motion-reduce:transition-none',
              expanded && 'rotate-180',
            )}
          />
        </Button>
      ) : null}
    </PdpSection>
  );
}
