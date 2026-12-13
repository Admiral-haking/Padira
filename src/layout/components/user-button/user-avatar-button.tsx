'use client';

import type { JSX } from 'react';
import { Button } from '@/components/ui/button';
import { Avatar } from '@/components/ui/avatar';
import type { AuthUser } from '@/auth';
import { getAvatarSrc, getDisplayName, getInitials } from './helpers';

interface UserAvatarButtonProps {
  user: AuthUser;
  onClick: () => void;
  open?: boolean;
}

/** Polished account trigger that opens the account drawer. */
export default function UserAvatarButton({
  user,
  onClick,
  open = false,
}: UserAvatarButtonProps): JSX.Element {
  const displayName = getDisplayName(user);
  const initials = getInitials(user);

  return (
    <Button
      type="button"
      variant="ghost"
      onClick={onClick}
      aria-label="حساب کاربری"
      aria-haspopup="dialog"
      aria-controls="account-navigation-drawer"
      aria-expanded={open}
      className="h-auto min-w-0 rounded-lg border border-secondary/30 bg-background p-px text-foreground shadow-none transition-colors hover:border-secondary hover:bg-background focus-visible:ring-2"
    >
      <span className="flex min-h-[42px] items-center gap-0 rounded-lg px-1 py-[3px] sm:gap-2 sm:px-1.5 min-[1536px]:px-2.5">
        <span className="relative shrink-0">
          <Avatar
            src={getAvatarSrc(user)}
            alt={displayName}
            fallback={initials ?? displayName.charAt(0)}
            imageSizes="35px"
            className="size-[35px] text-[15px] font-black"
          />
          <span
            aria-hidden="true"
            className="absolute right-0.5 bottom-0.5 size-[9px] rounded-full border-2 border-background bg-success"
          />
        </span>
        <span className="hidden max-w-[104px] truncate text-[13px] font-black min-[1536px]:block">
          {displayName}
        </span>
      </span>
    </Button>
  );
}
