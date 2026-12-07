import ArrowBackRoundedIcon from '@mui/icons-material/ArrowBackRounded';
import { Box, Stack, Typography } from '@mui/material';
import Link from 'next/link';

import CategoryIconFrame from '@/components/category/category-icon-frame';
import { getCategoryImageSrc } from '../category-image';

export type CategoryCircleItem = {
  id: string;
  name: string;
  path: string;
  imageId?: string | null;
  mediaId?: string | null;
};

/** PLP category tiles: larger on touch layouts and 160px on desktop. */
const linkSx = {
  flex: '0 0 auto',
  width: { xs: 138, sm: 132, lg: 164 },
  minHeight: { xs: 160, sm: 156, lg: 188 },
  scrollSnapAlign: 'start',
  textDecoration: 'none',
  p: { xs: 0.75, sm: 1 },
  borderRadius: 2,
  '&:focus-visible': { outline: '3px solid', outlineColor: 'info.main' },
} as const;

const labelSx = {
  mt: { xs: 0.75, sm: 1 },
  fontSize: { xs: 15.5, lg: 15.5 },
  fontFamily: 'Peyda, inherit',
  fontWeight: 800,
  letterSpacing: 0,
  color: 'text.primary',
  textAlign: 'center',
  lineHeight: 1.4,
  display: '-webkit-box',
  WebkitLineClamp: 2,
  WebkitBoxOrient: 'vertical',
  overflow: 'hidden',
} as const;

function CategoryCircle({ item, home = false }: { item: CategoryCircleItem; home?: boolean }) {
  return (
    <Stack
      component={Link}
      href={`/store/${item.path}`}
      alignItems="center"
      gap={0}
      sx={{
        ...linkSx,
        color: 'text.primary',
        transition: 'background-color 160ms ease',
        '@media (hover: hover)': {
          '&:hover': { bgcolor: 'rgba(var(--mui-palette-primary-mainChannel) / 0.035)' },
        },
      }}
    >
      <CategoryIconFrame
        name={item.name}
        src={getCategoryImageSrc(item)}
        size={{ xs: 124, sm: 108, lg: 146 }}
        imageSizes={
          home
            ? '(max-width: 575px) 120px, (max-width: 1023px) 152px, 172px'
            : '(max-width: 575px) 124px, (max-width: 1023px) 108px, 146px'
        }
        sx={{
          width: '100%',
          height: 'auto',
          aspectRatio: '1 / 1',
        }}
      />
      <Typography component="span" sx={labelSx}>
        {item.name}
      </Typography>
    </Stack>
  );
}

/**
 * Horizontal, scrollable row of categories with circular thumbnails.
 *
 * Shared by the category listing (as a subcategory nav) and the /store landing
 * page (as the root category row), so both surfaces present categories the same
 * way. Digikala keeps this to one scrollable line — the multi-row card grids
 * these replaced filled the entire first screen before any product appeared.
 */
export default function StoreCategoryCircles({
  items,
  parent,
  ariaLabel,
  home = false,
}: {
  items: CategoryCircleItem[];
  /** Optional "up one level" entry, rendered first with its own affordance. */
  parent?: CategoryCircleItem | null;
  ariaLabel: string;
  /** Homepage gives category logos a larger, more legible responsive footprint. */
  home?: boolean;
}) {
  if (items.length === 0 && !parent) return null;

  return (
    <Stack
      component="nav"
      aria-label={ariaLabel}
      direction={home ? 'column' : 'row'}
      gap={{ xs: 1, sm: 1.25, lg: home ? 1.5 : 1 }}
      sx={{
        mt: home ? 0 : { xs: 1, sm: 2 },
        mb: home ? 0 : { xs: 0.5, sm: 1.5 },
        ...(home
          ? {
              display: 'grid',
              gridTemplateColumns: {
                xs: 'repeat(2, minmax(0, 1fr))',
                sm: 'repeat(4, minmax(0, 1fr))',
                md: 'repeat(5, minmax(0, 1fr))',
                lg: 'repeat(6, minmax(0, 1fr))',
              },
              gap: { xs: 1, sm: 1.5, md: 2 },
              width: '100%',
            }
          : {
              overflowX: 'auto',
              scrollSnapType: 'x proximity',
            }),
        pb: { xs: 0.25, lg: home ? 0 : 2 },
        scrollbarWidth: 'none',
        '&::-webkit-scrollbar': { display: 'none' },
        // The homepage uses a real grid so tiles keep a readable width instead
        // of being compressed into a single flex row on narrow viewports.
      }}
    >
      {parent ? (
        <Stack
          component={Link}
          href={`/store/${parent.path}`}
          alignItems="center"
          justifyContent="center"
          gap={0.5}
          sx={{ ...linkSx, color: 'text.secondary' }}
        >
          <Stack
            alignItems="center"
            justifyContent="center"
            sx={{
              width: '100%',
              aspectRatio: '1 / 1',
              borderRadius: 1,
              border: '1px dashed',
              borderColor: 'divider',
              bgcolor: 'background.default',
            }}
          >
            {/* Mirrored: in RTL "back" points to the inline-end side. */}
            <ArrowBackRoundedIcon sx={{ fontSize: 22, transform: 'scaleX(-1)' }} />
          </Stack>
          <Typography component="span" sx={labelSx}>
            {parent.name}
          </Typography>
        </Stack>
      ) : null}

      {items.map((item) => (
        <Box
          key={item.id}
          sx={home ? { minWidth: 0, width: '100%', '& > a': { width: '100%' } } : undefined}
        >
          <CategoryCircle item={item} home={home} />
        </Box>
      ))}
    </Stack>
  );
}
