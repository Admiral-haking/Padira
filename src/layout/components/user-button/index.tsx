'use client';

import dynamic from 'next/dynamic';
import { useState, type JSX } from 'react';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useAuth, useLoginDialog } from '@/auth';
import { UserRound } from 'lucide-react';
import UserAvatarButton from './user-avatar-button';

const AccountDrawer = dynamic(() => import('./account-drawer'), {
  ssr: false,
  loading: () => null,
});

/** Header entry point: shows a loader, login button, or the user avatar + drawer. */
export default function UserButton({ compact = false }: { compact?: boolean } = {}): JSX.Element {
  const { user, status, setUser, logout } = useAuth();
  const { openLogin } = useLoginDialog();
  const [open, setOpen] = useState(false);

  if (status === 'loading' || status === 'idle') {
    return compact ? (
      <Skeleton className="size-7 rounded-full" role="status" aria-label="در حال بارگذاری حساب" />
    ) : (
      <Skeleton className="size-11 rounded-full" role="status" aria-label="در حال بارگذاری حساب" />
    );
  }

  if (!user) {
    if (compact) {
      return (
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label="ورود یا ثبت‌نام"
          onClick={() => openLogin()}
          className="size-7 rounded-full p-0 text-foreground"
        >
          <UserRound size={23} />
        </Button>
      );
    }

    return (
      <Button
        type="button"
        variant="secondary"
        onClick={() => openLogin()}
        aria-label="ورود یا ثبت‌نام"
        className="h-12 min-w-[130px] gap-2 rounded-full border-0 px-5 text-sm font-bold whitespace-nowrap shadow-none"
      >
        <UserRound size={20} />
        <span>ورود | ثبت‌نام</span>
      </Button>
    );
  }

  return (
    <>
      <UserAvatarButton user={user} open={open} onClick={() => setOpen(true)} />
      {open ? (
        <AccountDrawer
          user={user}
          open={open}
          onClose={() => setOpen(false)}
          onUserUpdate={setUser}
          onLogout={async () => {
            setOpen(false);
            await logout();
          }}
        />
      ) : null}
    </>
  );
}
