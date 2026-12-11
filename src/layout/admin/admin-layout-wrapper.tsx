'use client';

import { useMemo } from 'react';
import { AuthGuard } from '@/auth';
import { useAuth } from '@/auth/auth-context';
import { LayoutAdmin } from '@/layout/admin';
import { userHasAdminAccess } from '@/auth/permissions';
import { Skeleton } from '@/components/ui/skeleton';
import AdminTheme from './admin-theme';

interface AdminLayoutWrapperProps {
  children: React.ReactNode;
}

function UnauthorizedNotice() {
  return (
    <section className="flex min-h-[60vh] flex-col items-center justify-center gap-3 px-6 text-center">
      <h1 className="text-xl font-bold">دسترسی غیرمجاز</h1>
      <p className="max-w-[420px] text-sm leading-7 text-muted-foreground">
        برای مشاهده این بخش به سطح دسترسی بالاتری نیاز دارید. در صورت نیاز با مدیر سایت تماس بگیرید.
      </p>
    </section>
  );
}

function GuardedContent({ children }: AdminLayoutWrapperProps) {
  const { user } = useAuth();

  const allowed = useMemo(() => userHasAdminAccess(user), [user]);

  if (!allowed) {
    return (
      <LayoutAdmin>
        <UnauthorizedNotice />
      </LayoutAdmin>
    );
  }

  return <LayoutAdmin>{children}</LayoutAdmin>;
}

function LoadingFallback() {
  return (
    <div
      role="status"
      aria-label="در حال بررسی دسترسی"
      className="flex min-h-[60vh] items-center justify-center px-6"
    >
      <div className="w-full max-w-sm space-y-3">
        <Skeleton className="mx-auto h-8 w-40" />
        <Skeleton className="h-4 w-full" />
        <Skeleton className="mx-auto h-4 w-3/4" />
      </div>
      <span className="sr-only">در حال بررسی دسترسی</span>
    </div>
  );
}

export function AdminLayoutWrapper({ children }: AdminLayoutWrapperProps) {
  return (
    <AdminTheme>
      <AuthGuard fallback={<LoadingFallback />}>
        <GuardedContent>{children}</GuardedContent>
      </AuthGuard>
    </AdminTheme>
  );
}

export default AdminLayoutWrapper;
