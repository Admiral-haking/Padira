import { Button, Stack } from '@mui/material';
import Link from 'next/link';

import {
  SHELL_HEADER_NAV_ROW,
  SHELL_NAV_LINK_FONT_SIZE,
  SHELL_NAV_LINK_FONT_WEIGHT,
  SHELL_NAV_LINK_GAP,
} from '@/theme/shell-tokens';
import MegaMenu from '../components/mega-menu';

const NAV_LINKS = [
  { label: 'ویترین', href: '/' },
  { label: 'فروشگاه', href: '/store' },
  { label: 'تازه‌رسیده‌ها', href: '/store?sort=newest' },
  { label: 'شگفت‌انگیزها', href: '/store?sort=discount' },
  // Campaign landing for everything currently discounted.
  { label: 'اوتلت', href: '/outlet' },
  { label: 'بلاگ', href: '/blog' },
];

/**
 * Second header row: the category mega-menu trigger plus flat nav links.
 *
 * Digikala gives category navigation its own band under the search row. Pulling
 * it out of the primary row is what frees the search box, and it gives the
 * category tree a predictable position instead of floating between the logo and
 * a set of icon buttons.
 */
export default function HeaderNavRow({
  categories,
  brands,
}: {
  categories: unknown;
  brands: { name: string; count: number }[];
}) {
  return (
    <Stack
      component="nav"
      aria-label="ناوبری اصلی"
      direction="row"
      alignItems="center"
      gap={SHELL_NAV_LINK_GAP}
      sx={{
        minHeight: SHELL_HEADER_NAV_ROW,
        width: '100%',
        minWidth: 0,
        overflowX: 'auto',
        overflowY: 'hidden',
        scrollbarWidth: 'thin',
        '&::-webkit-scrollbar': { height: 5 },
        '& .MuiButton-root': {
          minWidth: 'auto',
          flexShrink: 0,
          px: 1,
          fontWeight: SHELL_NAV_LINK_FONT_WEIGHT,
          fontSize: SHELL_NAV_LINK_FONT_SIZE,
          color: 'text.primary',
          whiteSpace: 'nowrap',
          '&:hover': { bgcolor: 'action.hover' },
        },
      }}
    >
      <MegaMenu categories={categories as never} brands={brands} />

      {NAV_LINKS.map((link) => (
        <Button key={link.href} LinkComponent={Link} href={link.href} disableRipple>
          {link.label}
        </Button>
      ))}
    </Stack>
  );
}
