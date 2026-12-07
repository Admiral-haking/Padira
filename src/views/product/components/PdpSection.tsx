import { Box, Stack, Typography } from '@mui/material';
import type { ReactNode } from 'react';

import { PDP_SCROLL_MARGIN, pdpCardPadding, pdpCardSx } from '../pdp-tokens';

type PdpSectionProps = {
  /** Anchor id — also the scroll-spy target for the sticky section nav. */
  id?: string;
  title?: string;
  /** Rendered at the inline-end of the title row (e.g. a "see all" link). */
  action?: ReactNode;
  children: ReactNode;
  /** Drops the card chrome for sections that bring their own container. */
  bare?: boolean;
};

/**
 * A white content card on the warm page background — the unit the whole
 * below-the-fold column is built from.
 *
 * `scrollMarginTop` is set here rather than at each call site so anchor jumps
 * from the section nav clear the site header and the nav itself. Sections
 * without a `title` still get the anchor, which is what a "معرفی" block wrapping
 * its own heading needs.
 */
export default function PdpSection({ id, title, action, children, bare }: PdpSectionProps) {
  return (
    <Box
      component="section"
      id={id}
      aria-labelledby={id && title ? `${id}-heading` : undefined}
      sx={{
        ...(bare ? {} : pdpCardSx),
        ...(bare ? {} : { bgcolor: 'background.paper', border: 0, borderRadius: 0 }),
        p: bare ? 0 : pdpCardPadding,
        scrollMarginTop: PDP_SCROLL_MARGIN,
      }}
    >
      {title ? (
        <Stack
          direction="row"
          alignItems="center"
          justifyContent="space-between"
          gap={1}
          sx={{ mb: { xs: 1.25, md: 1.5 } }}
        >
          <Typography
            id={id ? `${id}-heading` : undefined}
            component="h2"
            sx={{ fontSize: { xs: 15, md: 17 }, fontWeight: 600 }}
          >
            {title}
          </Typography>
          {action}
        </Stack>
      ) : null}
      {children}
    </Box>
  );
}
