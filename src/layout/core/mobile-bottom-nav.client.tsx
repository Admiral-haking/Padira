'use client';

import { Heart, House } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';

import type { CategoryDocument } from '@/business/model-access/catalog/Category';
import CartButton from '../components/cart-button';
import MegaMenuMobile from '../components/mega-menu-mobile';
import UserButton from '../components/user-button';

function Label({ children }: { children: React.ReactNode }) {
  return <span className="text-[10.5px] font-semibold leading-none">{children}</span>;
}

export default function MobileBottomNavClient({ categories }: { categories: CategoryDocument[] }) {
  const pathname = usePathname() || '/';

  return (
    <nav
      aria-label="ناوبری موبایل"
      className="fixed inset-x-0 bottom-0 z-[1100] flex h-[calc(56px_+_env(safe-area-inset-bottom))] min-h-[calc(56px_+_env(safe-area-inset-bottom))] box-border items-stretch border-t border-border bg-background px-3 pt-[5px] pb-[calc(5px_+_env(safe-area-inset-bottom))] text-foreground min-[1200px]:hidden"
    >
      <Link
        href="/"
        aria-current={pathname === '/' ? 'page' : undefined}
        className={itemClassName(pathname === '/')}
      >
        <House size={23} />
        <Label>خانه</Label>
      </Link>
      <div
        aria-current={pathname.startsWith('/store') ? 'page' : undefined}
        className={itemClassName(pathname.startsWith('/store'))}
      >
        <MegaMenuMobile categories={categories} />
        <Label>دسته‌بندی</Label>
      </div>
      <div
        aria-current={pathname.startsWith('/cart') ? 'page' : undefined}
        className={itemClassName(pathname.startsWith('/cart'))}
      >
        <CartButton />
        <Label>سبد خرید</Label>
      </div>
      <Link
        href="/wishlist"
        aria-current={pathname.startsWith('/wishlist') ? 'page' : undefined}
        className={itemClassName(pathname.startsWith('/wishlist'))}
      >
        <Heart size={23} />
        <Label>علاقه‌مندی‌ها</Label>
      </Link>
      <div
        aria-current={
          pathname.startsWith('/auth') || pathname.startsWith('/orders') ? 'page' : undefined
        }
        className={itemClassName(pathname.startsWith('/auth') || pathname.startsWith('/orders'))}
      >
        <UserButton compact />
        <Label>حساب من</Label>
      </div>
    </nav>
  );
}

function itemClassName(active: boolean): string {
  return [
    'flex h-full min-h-11 min-w-0 flex-1 flex-col items-center justify-center rounded-lg text-foreground no-underline transition-colors duration-150',
    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-secondary',
    'active:bg-accent [&_.MuiIconButton-root]:h-11 [&_.MuiIconButton-root]:w-11 [&_.MuiIconButton-root]:p-0',
    '[&_.MuiButton-root]:h-11 [&_.MuiButton-root]:w-11 [&_.MuiButton-root]:min-w-11 [&_.MuiButton-root]:p-0 [&_.MuiButton-root]:text-[0px]',
    '[&_.MuiAvatar-root]:h-7 [&_.MuiAvatar-root]:w-7',
    active && 'bg-secondary/10 text-secondary [&_svg]:text-secondary [&_button]:text-secondary',
  ]
    .filter(Boolean)
    .join(' ');
}
