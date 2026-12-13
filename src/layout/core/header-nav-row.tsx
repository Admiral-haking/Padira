import Link from 'next/link';

import {
  SHELL_HEADER_NAV_ROW,
  SHELL_NAV_LINK_FONT_SIZE,
  SHELL_NAV_LINK_FONT_WEIGHT,
  SHELL_NAV_LINK_GAP,
} from '@/theme/shell-tokens';
import MegaMenu from '../components/mega-menu';
import { Button } from '@/components/ui/button';
import {
  NavigationMenu,
  NavigationMenuItem,
  NavigationMenuList,
} from '@/components/ui/navigation-menu';

const NAV_LINKS = [
  { label: 'ویترین', href: '/' },
  { label: 'فروشگاه', href: '/store' },
  { label: 'تازه‌رسیده‌ها', href: '/store?sort=newest' },
  { label: 'شگفت‌انگیزها', href: '/store?sort=discount' },
  // Campaign landing for baking supplies that are currently discounted.
  { label: 'فروش ویژه', href: '/outlet' },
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
    <nav
      aria-label="ناوبری اصلی"
      style={{ minHeight: SHELL_HEADER_NAV_ROW, gap: SHELL_NAV_LINK_GAP * 8 }}
      className="flex w-full min-w-0 items-center overflow-x-auto overflow-y-hidden [scrollbar-width:thin] [&::-webkit-scrollbar]:h-1"
    >
      <MegaMenu categories={categories as never} brands={brands} />

      <NavigationMenu className="max-w-none flex-1 justify-start">
        <NavigationMenuList className="justify-start gap-1">
          {NAV_LINKS.map((link) => (
            <NavigationMenuItem key={link.href}>
              <Button
                asChild
                variant="ghost"
                size="sm"
                style={{
                  fontSize: SHELL_NAV_LINK_FONT_SIZE,
                  fontWeight: SHELL_NAV_LINK_FONT_WEIGHT,
                }}
                className="h-10 rounded-lg px-3 text-foreground hover:bg-muted hover:text-foreground"
              >
                <Link href={link.href}>{link.label}</Link>
              </Button>
            </NavigationMenuItem>
          ))}
        </NavigationMenuList>
      </NavigationMenu>
    </nav>
  );
}
