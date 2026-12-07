'use client';

import ExpandMoreRoundedIcon from '@mui/icons-material/ExpandMoreRounded';
import { Box, Button, Typography } from '@mui/material';
import { useEffect, useRef, useState } from 'react';

import PdpSection from './PdpSection';

/** Collapsed height, in px. Roughly six lines — enough to judge relevance. */
const CLAMP_HEIGHT = 190;

type ProductDescriptionProps = {
  description?: string;
  /** Pre-sanitised HTML (server-side). When present, renders as markup. */
  descriptionHtml?: string;
};

const bodySx = {
  color: 'text.secondary',
  fontSize: 14,
  lineHeight: 2.1,
  '& h2, & h3': { color: 'text.primary', fontWeight: 800, lineHeight: 1.6, fontSize: 15 },
  '& ul, & ol': { pr: 2.5 },
  '& li + li': { mt: 0.65 },
} as const;

/**
 * "معرفی" — expanded by default with a fade-out clamp, the way Digikala shows it.
 *
 * This used to be a collapsed accordion, which meant the description was one
 * click away from every shopper and invisible to a skim. A clamp keeps the page
 * short without hiding the opening lines, and the toggle only appears when the
 * content actually overflows.
 */
export default function ProductDescription({
  description,
  descriptionHtml,
}: ProductDescriptionProps) {
  const [expanded, setExpanded] = useState(false);
  const [overflows, setOverflows] = useState(false);
  const bodyRef = useRef<HTMLDivElement | null>(null);

  // Measure after paint: a short description should not render a dead "بیشتر"
  // button, and the height is only knowable once the text has laid out.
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
      <Box sx={{ position: 'relative' }}>
        <Box
          ref={bodyRef}
          sx={{
            maxHeight: collapsed ? CLAMP_HEIGHT : 'none',
            overflow: 'hidden',
          }}
        >
          {descriptionHtml ? (
            <Typography
              component="div"
              sx={bodySx}
              dangerouslySetInnerHTML={{ __html: descriptionHtml }}
            />
          ) : (
            <Typography component="div" sx={{ ...bodySx, whiteSpace: 'pre-line' }}>
              {description}
            </Typography>
          )}
        </Box>

        {collapsed ? (
          <Box
            aria-hidden
            sx={{
              position: 'absolute',
              insetInline: 0,
              bottom: 0,
              height: 72,
              background:
                'linear-gradient(to top, var(--mui-palette-background-paper), transparent)',
            }}
          />
        ) : null}
      </Box>

      {overflows ? (
        <Button
          size="small"
          color="secondary"
          onClick={() => setExpanded((previous) => !previous)}
          endIcon={
            <ExpandMoreRoundedIcon
              sx={{
                transition: 'transform 180ms ease',
                transform: expanded ? 'rotate(180deg)' : 'none',
              }}
            />
          }
          sx={{ mt: 1, fontWeight: 700, fontSize: 13 }}
        >
          {expanded ? 'بستن' : 'مشاهده بیشتر'}
        </Button>
      ) : null}
    </PdpSection>
  );
}
