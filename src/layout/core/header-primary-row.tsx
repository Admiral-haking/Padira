import { Box, Stack } from '@mui/material';

import Logo from '@/components/logo';
import StorefrontSearch, {
  type StorefrontSearchPromo,
} from '@/components/search/storefront-search';
import { SHELL_HEADER_PRIMARY_ROW } from '@/theme/shell-tokens';
import CartButton from '../components/cart-button';
import UserButton from '../components/user-button';

/**
 * Top header row: identity on one side, search in the middle, account actions on
 * the other — Digikala's split.
 *
 * The old single-row header packed ten children (logo, mega menu, nav links,
 * search and four icon buttons) into 83px, which left the search box fighting the
 * nav for width. Separating identity/search/actions from category navigation lets
 * search take the space it needs.
 */
export default function HeaderPrimaryRow({ searchPromo }: { searchPromo?: StorefrontSearchPromo }) {
  return (
    <Stack
      direction="row"
      alignItems="center"
      gap={2}
      sx={{ minHeight: SHELL_HEADER_PRIMARY_ROW, width: '100%' }}
    >
      <Stack direction="row" alignItems="center" gap={1} sx={{ flexShrink: 0 }}>
        <CartButton />
        <UserButton />
      </Stack>

      {/* Search owns the slack: it is the primary way people reach a product. */}
      <Box sx={{ flex: '1 1 0%', minWidth: 0, display: 'flex', justifyContent: 'center' }}>
        <StorefrontSearch placeholder="جست‌وجوی کالا، برند یا دسته‌بندی..." promo={searchPromo} />
      </Box>

      <Box sx={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
        <Logo size={36} showName />
      </Box>
    </Stack>
  );
}
