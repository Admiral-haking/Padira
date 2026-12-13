'use client';

import { useEffect, useRef, type JSX } from 'react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Drawer, DrawerContent, DrawerOverlay } from '@/components/ui/drawer';
import { ClipboardList, Heart, LogOut, ShieldCheck } from 'lucide-react';
import type { AuthUser } from '@/auth';
import ProfileForm from '../profile-form';
import AccountDrawerHeader from './account-drawer-header';
import { hasElevatedRole } from './helpers';

interface AccountDrawerProps {
  user: AuthUser;
  open: boolean;
  onClose: () => void;
  onUserUpdate: (user: AuthUser) => void;
  onLogout: () => void;
}

const actionClassName =
  'min-h-[42px] w-full justify-start gap-2 rounded-lg py-2 font-bold shadow-none';

/** Right-anchored account drawer: hero header, profile form and actions. */
export default function AccountDrawer({
  user,
  open,
  onClose,
  onUserUpdate,
  onLogout,
}: AccountDrawerProps): JSX.Element {
  const drawerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;

    const drawer = drawerRef.current;
    if (!drawer) return;

    const previousFocus =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const focusableSelector =
      'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';
    const getFocusable = () =>
      Array.from(drawer.querySelectorAll<HTMLElement>(focusableSelector)).filter(
        (element) =>
          element.getClientRects().length > 0 && element.getAttribute('aria-hidden') !== 'true',
      );

    (getFocusable()[0] ?? drawer).focus({ preventScroll: true });

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key !== 'Tab') return;
      const focusable = getFocusable();
      if (focusable.length === 0) {
        event.preventDefault();
        drawer.focus();
        return;
      }

      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (
        event.shiftKey &&
        (document.activeElement === first || document.activeElement === drawer)
      ) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    drawer.addEventListener('keydown', handleKeyDown);
    return () => {
      drawer.removeEventListener('keydown', handleKeyDown);
      if (previousFocus?.isConnected) previousFocus.focus({ preventScroll: true });
    };
  }, [open]);

  return (
    <Drawer
      open={open}
      onOpenChange={(nextOpen) => {
        if (!nextOpen) onClose();
      }}
    >
      <DrawerOverlay className="bg-black/[0.32]" />
      <DrawerContent
        ref={drawerRef}
        id="account-navigation-drawer"
        aria-labelledby="account-drawer-title"
        className="fixed inset-y-2 left-auto right-2 z-50 m-0 h-[calc(100dvh-16px)] max-h-[calc(100dvh-16px)] w-[350px] max-w-[calc(100vw-16px)] translate-y-0 overflow-hidden rounded-2xl border border-border bg-background p-0 text-foreground shadow-xl outline-none max-[599px]:inset-y-0 max-[599px]:left-auto max-[599px]:right-0 max-[599px]:top-0 max-[599px]:bottom-0 max-[599px]:h-dvh max-[599px]:max-h-dvh max-[599px]:w-[300px] max-[599px]:max-w-full max-[599px]:rounded-none"
      >
        <div role="presentation" className="flex h-full flex-col bg-background">
          <AccountDrawerHeader user={user} onClose={onClose} />

          <div className="flex-1 overflow-y-auto p-3">
            <nav className="space-y-2" onClick={onClose} aria-label="پیوندهای حساب کاربری">
              <Button asChild variant="secondary" className={actionClassName}>
                <Link href="/orders">
                  <ClipboardList size={18} />
                  <span>سفارش‌ها</span>
                </Link>
              </Button>
              <Button asChild variant="outline" className={actionClassName}>
                <Link href="/wishlist">
                  <Heart size={18} />
                  <span>علاقه‌مندی‌ها</span>
                </Link>
              </Button>
              {hasElevatedRole(user) ? (
                <Button asChild variant="outline" className={actionClassName}>
                  <Link href="/admin">
                    <ShieldCheck size={18} />
                    <span>پنل مدیریت</span>
                  </Link>
                </Button>
              ) : null}

              <Button
                type="button"
                variant="ghost"
                onClick={onLogout}
                className={`${actionClassName} text-destructive hover:bg-destructive/10 hover:text-destructive`}
              >
                <LogOut size={18} />
                <span>خروج از حساب</span>
              </Button>
            </nav>

            <div className="mt-5">
              <ProfileForm user={user} onSuccess={onUserUpdate} />
            </div>
          </div>
        </div>
      </DrawerContent>
    </Drawer>
  );
}
