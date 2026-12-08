import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';

import { cn } from '@/lib/utils';

function NavigationMenu({ className, ...props }: React.ComponentProps<'nav'>) {
  return (
    <nav
      data-slot="navigation-menu"
      className={cn('relative z-10 flex max-w-max flex-1 items-center justify-center', className)}
      {...props}
    />
  );
}

function NavigationMenuList({ className, ...props }: React.ComponentProps<'ul'>) {
  return (
    <ul
      data-slot="navigation-menu-list"
      className={cn('group flex flex-1 list-none items-center justify-center gap-1', className)}
      {...props}
    />
  );
}

const NavigationMenuLink = React.forwardRef<
  HTMLAnchorElement,
  React.ComponentProps<'a'> & { asChild?: boolean }
>(({ className, asChild = false, ...props }, ref) => {
  const Comp = asChild ? Slot : 'a';
  return (
    <Comp
      ref={ref}
      data-slot="navigation-menu-link"
      className={cn(
        'inline-flex items-center justify-center rounded-md px-3 py-2 text-sm font-medium hover:bg-accent hover:text-accent-foreground focus-visible:outline-2 focus-visible:outline-ring',
        className,
      )}
      {...props}
    />
  );
});
NavigationMenuLink.displayName = 'NavigationMenuLink';

function NavigationMenuItem({ className, ...props }: React.ComponentProps<'li'>) {
  return <li data-slot="navigation-menu-item" className={cn('relative', className)} {...props} />;
}

export { NavigationMenu, NavigationMenuList, NavigationMenuLink, NavigationMenuItem };
