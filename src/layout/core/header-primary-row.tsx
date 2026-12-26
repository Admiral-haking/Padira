import Logo from '@/components/logo';
import StorefrontSearch, {
  type StorefrontSearchPromo,
} from '@/components/search/storefront-search';
import { SHELL_HEADER_PRIMARY_ROW } from '@/theme/shell-tokens';
import CartButton from '../components/cart-button';
import UserButton from '../components/user-button';

/**
 * One clear hierarchy for the top row: brand, search, then account actions.
 *
 * The old single-row header packed ten children (logo, mega menu, nav links,
 * search and four icon buttons) into 83px, which left the search box fighting the
 * nav for width. Separating identity/search/actions from category navigation lets
 * search take the space it needs.
 */
export default function HeaderPrimaryRow({ searchPromo }: { searchPromo?: StorefrontSearchPromo }) {
  return (
    <div style={{ minHeight: SHELL_HEADER_PRIMARY_ROW }} className="flex w-full items-center gap-3">
      <div className="flex shrink-0 items-center">
        <Logo size={38} showName priority />
      </div>

      {/* Search owns the slack: it is the primary way people reach a product. */}
      <div className="flex min-w-0 flex-1 justify-center px-2">
        <StorefrontSearch placeholder="جست‌وجوی کالا، برند یا دسته‌بندی..." promo={searchPromo} />
      </div>

      <div className="flex shrink-0 items-center gap-1">
        <UserButton />
        <CartButton />
      </div>
    </div>
  );
}
