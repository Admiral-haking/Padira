'use client';

import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { ArrowLeft, LoaderCircle, LogOut, ShieldAlert } from 'lucide-react';

import { useAuth } from '@/auth';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';

export default function AccessDeniedPage() {
  const router = useRouter();
  const { logout } = useAuth();
  const [switchingAccount, setSwitchingAccount] = useState(false);

  async function switchAccount() {
    if (switchingAccount) return;
    setSwitchingAccount(true);
    await logout();
    router.replace('/auth?redirect=/admin');
  }

  return (
    <main
      dir="rtl"
      className="flex min-h-dvh items-center justify-center bg-background px-4 py-10 text-foreground"
    >
      <Card className="w-full max-w-lg gap-0 overflow-hidden rounded-2xl border-border p-0 shadow-none">
        <CardHeader className="items-center gap-3 px-6 pb-4 pt-8 text-center sm:px-8">
          <div className="grid size-14 place-items-center rounded-2xl bg-destructive/10 text-destructive">
            <ShieldAlert aria-hidden="true" className="size-7" />
          </div>
          <CardTitle className="text-xl font-extrabold">دسترسی به مدیریت مجاز نیست</CardTitle>
          <CardDescription className="max-w-sm text-sm leading-7">
            حساب فعلی اجازهٔ ورود به پنل مدیریت را ندارد. اگر شمارهٔ مدیر فروشگاه را وارد کرده‌اید،
            یک‌بار خارج شوید و دوباره وارد شوید.
          </CardDescription>
        </CardHeader>

        <CardContent className="space-y-3 px-6 pb-8 sm:px-8">
          <Button
            type="button"
            className="h-11 w-full font-bold"
            onClick={switchAccount}
            disabled={switchingAccount}
          >
            {switchingAccount ? (
              <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            ) : (
              <LogOut aria-hidden="true" className="size-4" />
            )}
            {switchingAccount ? 'در حال خروج...' : 'خروج و ورود با حساب دیگر'}
          </Button>
          <Button asChild type="button" variant="outline" className="h-11 w-full">
            <Link href="/">
              بازگشت به فروشگاه
              <ArrowLeft aria-hidden="true" className="size-4" />
            </Link>
          </Button>
        </CardContent>
      </Card>
    </main>
  );
}
