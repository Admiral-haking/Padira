import { Stack, Typography } from '@mui/material';

import ExpandableText from './expandable-text';

/**
 * The homepage's `<h1>`.
 *
 * The page had no `h1` at all — measured, not assumed — which leaves the single
 * most important page on the site without its main heading for search engines and
 * for anyone navigating by headings with a screen reader.
 *
 * It is deliberately restrained rather than a hero slab: Digikala opens a
 * storefront with navigation, and the redesign already moved the page's visual
 * weight onto the category row and the product grids.
 */
export default function HomeIntro({ appName, tagline }: { appName: string; tagline?: string }) {
  return (
    <Stack spacing={0.25} sx={{ pt: 1, pb: 0.5 }}>
      <Typography
        component="h1"
        sx={{ fontSize: { xs: 16, md: 18 }, fontWeight: 700, lineHeight: 1.5 }}
      >
        {appName}
      </Typography>
      {/* Clamped with a "show more" so a long operator-written description does
          not stretch the bottom of the page — the toggle only appears when the
          text actually overflows. */}
      {tagline ? <ExpandableText lines={2}>{tagline}</ExpandableText> : null}
    </Stack>
  );
}
