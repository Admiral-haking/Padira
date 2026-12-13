'use client';

import type { JSX } from 'react';
import { Button } from '@/components/ui/button';
import { Avatar } from '@/components/ui/avatar';
import { DrawerTitle } from '@/components/ui/drawer';
import { X } from 'lucide-react';
import type { AuthUser } from '@/auth';
import { getAvatarSrc, getDisplayName, getInitials } from './helpers';

interface AccountDrawerHeaderProps {
  user: AuthUser;
  onClose: () => void;
}

/** Header with the account identity and close action at the top of the drawer. */
export default function AccountDrawerHeader({
  user,
  onClose,
}: AccountDrawerHeaderProps): JSX.Element {
  const displayName = getDisplayName(user);
  const initials = getInitials(user);

  return (
    <header className="relative overflow-hidden bg-secondary px-4 py-3.5 text-secondary-foreground">
      <Button
        type="button"
        variant="ghost"
        size="icon"
        onClick={onClose}
        aria-label="بستن"
        className="absolute top-2.5 left-2.5 z-10 size-11 rounded-full bg-foreground/10 text-secondary-foreground hover:bg-foreground/20"
      >
        <X size={20} />
      </Button>

      <div className="relative z-0 flex items-center gap-2 pe-14">
        <Avatar
          src={getAvatarSrc(user)}
          alt={displayName}
          fallback={initials ?? displayName.charAt(0)}
          imageSizes="52px"
          className="size-[52px] border-2 border-background/70 bg-background text-xl font-bold text-foreground"
        />
        <div className="min-w-0 space-y-0.5">
          <DrawerTitle id="account-drawer-title" className="truncate text-base font-extrabold">
            {displayName}
          </DrawerTitle>
          <p dir="ltr" className="text-sm text-secondary-foreground/85">
            {user.phone}
          </p>
        </div>
      </div>
    </header>
  );
}
