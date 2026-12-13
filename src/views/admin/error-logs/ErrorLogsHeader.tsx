'use client';

import { Download, RefreshCw, Share2, Trash2 } from 'lucide-react';

import { Button } from '@/components/ui/button';
import { Card, CardContent } from '@/components/ui/card';

type Props = {
  exportUrl: string;
  onRefresh: () => void;
  onShare: () => void;
  onCleanup: () => void;
};

export function ErrorLogsHeader({ exportUrl, onRefresh, onShare, onCleanup }: Props) {
  return (
    <Card>
      <CardContent className="flex flex-col justify-between gap-5 p-4 sm:p-6 xl:flex-row xl:items-center">
        <div className="space-y-2">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted-foreground">
            عملیات و پایش
          </p>
          <h1 className="text-2xl font-black tracking-tight sm:text-3xl">لاگ خطاهای پروژه</h1>
          <p className="max-w-3xl text-sm leading-7 text-muted-foreground">
            خطاهای API، پرداخت و فرایندهای داخلی را پیگیری کنید و در صورت نیاز گزارش بگیرید.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" onClick={onRefresh}>
            <RefreshCw aria-hidden="true" />
            به‌روزرسانی
          </Button>
          <Button asChild variant="outline">
            <a href={exportUrl} download>
              <Download aria-hidden="true" />
              خروجی CSV
            </a>
          </Button>
          <Button asChild variant="outline">
            <a href={exportUrl.replace('export=csv', 'export=json')} download>
              <Download aria-hidden="true" />
              خروجی JSON
            </a>
          </Button>
          <Button asChild variant="outline">
            <a href={exportUrl.replace('export=csv', 'export=text')} download>
              <Download aria-hidden="true" />
              خروجی متن
            </a>
          </Button>
          <Button type="button" variant="outline" onClick={onShare}>
            <Share2 aria-hidden="true" />
            اشتراک فیلترها
          </Button>
          <Button
            type="button"
            variant="outline"
            className="border-destructive/30 text-destructive hover:bg-destructive/5 hover:text-destructive"
            onClick={onCleanup}
          >
            <Trash2 aria-hidden="true" />
            پاکسازی حل‌شده‌های قدیمی
          </Button>
        </div>
      </CardContent>
    </Card>
  );
}
