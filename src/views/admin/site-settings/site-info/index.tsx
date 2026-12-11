import Link from 'next/link';
import { ArrowRight } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { AdminShadcnBridge } from '@/components/admin/admin-shadcn-bridge';

import SiteInfoForm from './site-info-form';

export default function SiteInfoSettingsView() {
  return (
    <AdminShadcnBridge>
      <main className="mx-auto w-full max-w-6xl px-3 py-5 sm:px-4 md:px-6 md:py-8">
        <header className="mb-6">
          <Button asChild variant="ghost" size="sm" className="mb-3 -ms-3">
            <Link href="/admin">
              <ArrowRight className="size-4" aria-hidden="true" />
              بازگشت به داشبورد
            </Link>
          </Button>
          <p className="mb-1 text-sm font-semibold text-muted-foreground">پادیرا · تنظیمات سایت</p>
          <h1 className="text-2xl font-black tracking-tight sm:text-3xl">اطلاعات پایهٔ سایت</h1>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-muted-foreground">
            نام برند، لوگو، راه‌های ارتباطی و محتوای نمایشی فروشگاه را از اینجا مدیریت کنید.
          </p>
        </header>
        <SiteInfoForm />
      </main>
    </AdminShadcnBridge>
  );
}
