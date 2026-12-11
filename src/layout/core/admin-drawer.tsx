'use client';

import { PanelLeftClose, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Drawer, DrawerContent, DrawerOverlay, DrawerTitle } from '@/components/ui/drawer';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';
import AdminMenu from '../components/admin-menu';

export default function AdminDrawer() {
  const [open, setOpen] = useState(false);
  const [collapsed, setCollapsed] = useState(false);

  useEffect(() => {
    const toggle = () => setOpen((last) => !last);
    const buttons = ['menu-admin-button', 'menu-admin-button-xs']
      .map((id) => window.document.getElementById(id))
      .filter((button): button is HTMLElement => Boolean(button));
    buttons.forEach((button) => button.addEventListener('click', toggle));
    return () => buttons.forEach((button) => button.removeEventListener('click', toggle));
  }, []);
  return (
    <Drawer open={open} onOpenChange={setOpen}>
      <DrawerOverlay />
      <DrawerContent
        id="admin-navigation-drawer"
        aria-label="منوی مدیریت"
        className={cn(
          'right-0 left-auto top-0 m-0 h-full max-h-none -translate-y-0 transform-none rounded-none border-y-0 border-s border-e-0 p-0',
          collapsed ? 'w-[76px]' : 'w-[min(400px,calc(100vw-24px))]',
        )}
      >
        <div className="relative h-full min-w-0 overflow-y-auto bg-card px-3 pb-5 pt-20 sm:px-4">
          <AdminMenu collapsed={collapsed} />
        </div>

        <div className="absolute inset-x-0 top-0 flex items-center justify-between gap-4 border-b border-border bg-card p-4">
          {!collapsed ? (
            <DrawerTitle className="text-base font-extrabold">منوی مدیریت</DrawerTitle>
          ) : null}

          <div className="flex gap-1">
            <Button
              variant="ghost"
              size="icon"
              title={collapsed ? 'نمایش منوی کامل' : 'حالت فشرده'}
              aria-label={collapsed ? 'نمایش منوی کامل' : 'حالت فشرده'}
              onClick={() => setCollapsed((value) => !value)}
            >
              <PanelLeftClose aria-hidden="true" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              aria-label="بستن منو"
              onClick={() => setOpen(false)}
            >
              <X aria-hidden="true" />
            </Button>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
