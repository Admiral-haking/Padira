'use client';

import { useEffect, useRef, useState } from 'react';

import { Button } from '@/components/ui/button';

/**
 * Body copy that clamps to `lines` and offers a "show more" toggle — but only
 * when the text genuinely overflows.
 *
 * The check is measured (`scrollHeight > clientHeight`) rather than guessed from
 * character count: the copy is operator-entered Persian prose at a responsive
 * width, so a length threshold would put a "show more" under two lines on a wide
 * screen and hide a real overflow on a narrow one. A toggle that reveals nothing
 * is worse than no toggle.
 */
export default function ExpandableText({
  children,
  lines = 4,
}: {
  children: string;
  lines?: number;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      // Only meaningful while clamped; once expanded the two heights match.
      if (expanded) return;
      setOverflows(el.scrollHeight - el.clientHeight > 1);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [children, expanded]);

  return (
    <div>
      <p
        ref={ref}
        className="mx-auto max-w-[900px] text-justify text-[13px] leading-[1.9] text-muted-foreground md:text-[13.5px]"
        style={
          expanded
            ? undefined
            : {
                display: '-webkit-box',
                WebkitLineClamp: lines,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }
        }
      >
        {children}
      </p>

      {overflows ? (
        <Button
          type="button"
          size="sm"
          variant="link"
          onClick={() => setExpanded((value) => !value)}
          className="mt-1 h-auto px-0 py-0 text-[12.5px] font-semibold text-accent"
        >
          {expanded ? 'بستن' : 'مشاهده بیشتر'}
        </Button>
      ) : null}
    </div>
  );
}
