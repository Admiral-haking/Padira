import Image from 'next/image';
import { Cake } from 'lucide-react';

import { Badge } from '@/components/ui/badge';
import { Card, CardContent, CardDescription, CardHeader } from '@/components/ui/card';
import { loadSiteInfo } from '@/lib/cache';
import { resolveStoreName } from '@/services/settings/storeName';

export default async function SiteMaintenancePage() {
  const [info, name] = await Promise.all([loadSiteInfo(), resolveStoreName()]);
  const logoId = info?.logo?.thumbId ?? info?.logo?.mobileId ?? info?.logo?.originalId;
  const logoSrc = logoId ? `/api/media/${String(logoId)}` : null;

  return (
    <main
      dir="rtl"
      aria-labelledby="maintenance-title"
      className="grid min-h-dvh place-items-center bg-background px-4 py-10 text-foreground"
    >
      <Card className="w-full max-w-xl gap-0 overflow-hidden rounded-3xl border-border/70 bg-card p-0 shadow-sm">
        <div aria-hidden="true" className="h-1.5 bg-primary" />
        <CardHeader className="items-center gap-4 px-6 pb-5 pt-9 text-center sm:px-10 sm:pt-12">
          <div className="grid size-20 place-items-center overflow-hidden rounded-3xl border border-primary/15 bg-primary/5 text-primary">
            {logoSrc ? (
              <Image
                src={logoSrc}
                alt={name}
                width={56}
                height={56}
                unoptimized
                className="size-14 object-contain"
              />
            ) : (
              <Cake aria-hidden="true" className="size-10" />
            )}
          </div>
          <Badge variant="outline" className="border-primary/20 bg-primary/5 text-primary">
            فروشگاه لوازم قنادی
          </Badge>
          <h1 id="maintenance-title" className="text-2xl font-black leading-relaxed sm:text-3xl">
            فروشگاه {name} در حال به‌روزرسانی است
          </h1>
          <CardDescription className="max-w-md text-sm leading-8 sm:text-base">
            در حال انجام به‌روزرسانی و بررسی‌های فنی هستیم. اطلاعات شما محفوظ است و فروشگاه به‌زودی
            دوباره در دسترس قرار می‌گیرد.
          </CardDescription>
        </CardHeader>
        <CardContent className="px-6 pb-9 text-center sm:px-10 sm:pb-12">
          <div aria-hidden="true" className="mx-auto h-px max-w-xs bg-border" />
          <p className="mt-5 text-xs font-medium text-muted-foreground">با سپاس از شکیبایی شما</p>
        </CardContent>
      </Card>
    </main>
  );
}
