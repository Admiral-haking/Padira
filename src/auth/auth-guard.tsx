'use client';

import { useEffect, type ReactNode } from 'react';
import { LoaderCircle, LockKeyhole } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useAuth } from './auth-context';
import { useLoginDialog } from './login-dialog';

interface AuthGuardProps extends ChildrenProps {
  /** @deprecated kept for compatibility — the inline login modal is used now. */
  redirectTo?: string;
  fallback?: ReactNode;
}

export function AuthGuard({ children, fallback }: AuthGuardProps) {
  const { user, status, isLoading } = useAuth();
  const { openLogin } = useLoginDialog();
  const loading = isLoading || status === 'loading' || status === 'idle';

  // Open the inline login modal instead of navigating away; the page renders as
  // soon as the user signs in (no round-trip to /auth and back).
  useEffect(() => {
    if (!loading && !user) {
      openLogin();
    }
  }, [loading, user, openLogin]);

  if (loading) {
    return fallback ? (
      <>{fallback}</>
    ) : (
      <div className="flex min-h-[50vh] items-center justify-center" aria-label="در حال بررسی ورود">
        <LoaderCircle aria-hidden="true" className="size-8 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    if (fallback) return <>{fallback}</>;
    return (
      <div className="flex min-h-[50vh] flex-col items-center justify-center gap-4 px-4 text-center">
        <LockKeyhole aria-hidden="true" className="size-11 text-primary" />
        <h2 className="text-lg font-extrabold">برای مشاهدهٔ این بخش وارد شوید</h2>
        <Button onClick={() => openLogin()} className="rounded-lg px-8 font-bold">
          ورود / ثبت‌نام
        </Button>
      </div>
    );
  }

  return <>{children}</>;
}
