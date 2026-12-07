'use client';

import { Box, Button, Typography } from '@mui/material';
import { useEffect, useRef, useState } from 'react';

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
    <Box>
      <Typography
        ref={ref}
        sx={{
          fontSize: { xs: 13, md: 13.5 },
          color: 'text.secondary',
          lineHeight: 1.9,
          // Centred, not flush to the inline-start edge. `maxWidth` alone left
          // the measure pinned to the right in RTL with a wide empty gutter on
          // the left, which read as broken alignment rather than as a column.
          maxWidth: 900,
          mx: 'auto',
          textAlign: 'justify',
          ...(expanded
            ? {}
            : {
                display: '-webkit-box',
                WebkitLineClamp: lines,
                WebkitBoxOrient: 'vertical',
                overflow: 'hidden',
              }),
        }}
      >
        {children}
      </Typography>

      {overflows ? (
        <Button
          type="button"
          size="small"
          variant="text"
          color="secondary"
          onClick={() => setExpanded((value) => !value)}
          sx={{ mt: 0.5, px: 0, fontSize: 12.5, fontWeight: 600 }}
        >
          {expanded ? 'بستن' : 'مشاهده بیشتر'}
        </Button>
      ) : null}
    </Box>
  );
}
